"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://api.maestroagents.atendbrasil.com";

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "new", label: "Novos" },
  { key: "scheduled", label: "Agendados" },
  { key: "incomplete", label: "Incompletos" },
  { key: "human", label: "Precisa humano" },
  { key: "done", label: "Finalizados" },
];

function getStoredToken() {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("maestro_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("authToken") ||
    sessionStorage.getItem("maestro_token") ||
    sessionStorage.getItem("token") ||
    ""
  );
}

function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw =
    localStorage.getItem("maestro_user") ||
    localStorage.getItem("user") ||
    sessionStorage.getItem("maestro_user") ||
    "";
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function apiGet(path, token) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("unauthorized");
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

async function apiPatch(path, token, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.leads)) return value.leads;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.results)) return value.results;
  if (Array.isArray(value?.crmLeads)) return value.crmLeads;
  return [];
}

function parseMaybeJson(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  if (typeof value !== "string") return {};

  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return {};

  try {
    return JSON.parse(trimmed);
  } catch {
    return {};
  }
}

function textFrom(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

function firstText(...values) {
  for (const value of values) {
    const text = textFrom(value).trim();
    if (text) return text;
  }
  return "";
}

function splitList(value) {
  if (Array.isArray(value)) return value.map(textFrom).filter(Boolean);
  const text = textFrom(value);
  if (!text) return [];
  return text
    .split(/[,;\n|]+/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function extractPhone(...values) {
  const joined = values.map(textFrom).join(" ");
  const matches = joined.match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?\d{4,5}[-.\s]?\d{4}/g);
  if (!matches?.length) return "";
  return matches[0].replace(/[^\d+]/g, "");
}

function extractEmail(...values) {
  const joined = values.map(textFrom).join(" ");
  const match = joined.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : "";
}

function cleanName(value) {
  const text = textFrom(value)
    .replace(/telefone.*$/i, "")
    .replace(/whats.*$/i, "")
    .replace(/[0-9+().-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const invalid = [
    "oi",
    "ola",
    "olá",
    "sim",
    "nao",
    "não",
    "cliente",
    "cliente sem nome",
    "qual e o seu nome",
    "qual é o seu nome",
    "preco",
    "preço",
    "obrigado",
  ];

  if (!text || invalid.includes(text.toLowerCase())) return "";
  if (text.length < 3) return "";
  return text;
}

function normalizeStatus(rawLead, payload, hasContact, hasPreference) {
  const raw = firstText(payload.status, rawLead.status, payload.leadStatus).toLowerCase();

  if (raw.includes("final") || raw.includes("done") || raw.includes("fechado")) {
    return "done";
  }

  if (raw.includes("humano") || raw.includes("transfer")) {
    return "human";
  }

  if (raw.includes("agenda") || raw.includes("scheduled")) {
    return hasContact ? "scheduled" : "incomplete";
  }

  if (raw.includes("incompleto")) {
    return "incomplete";
  }

  if (hasPreference && hasContact) return "scheduled";
  if (!hasContact) return "incomplete";
  return "new";
}

function statusLabel(status) {
  const labels = {
    new: "lead capturado",
    scheduled: "agendado",
    incomplete: "lead incompleto",
    human: "precisa humano",
    done: "finalizado",
  };
  return labels[status] || "lead";
}

function statusClass(status) {
  if (status === "scheduled" || status === "new") return "ok";
  if (status === "done") return "done";
  if (status === "human") return "human";
  return "warn";
}

function normalizeLead(rawLead, index, agentFallback = null) {
  const parsedFields = [
    rawLead.payload,
    rawLead.data,
    rawLead.metadata,
    rawLead.lead,
    rawLead.leadData,
    rawLead.content,
    rawLead.message,
    rawLead.summary,
  ].map(parseMaybeJson);

  const payload = Object.assign({}, ...parsedFields, rawLead);
  const allText = [
    rawLead,
    payload,
    payload.lastUserMessage,
    payload.lastAssistantMessage,
    payload.summary,
    payload.description,
  ]
    .map(textFrom)
    .join(" ");

  const name = cleanName(
    firstText(
      payload.name,
      payload.customerName,
      payload.clientName,
      payload.contactName,
      payload.nome,
      rawLead.name
    )
  );

  const phone = firstText(
    payload.phone,
    payload.whatsapp,
    payload.whatsApp,
    payload.telephone,
    payload.telefone,
    extractPhone(allText)
  );

  const email = firstText(
    payload.email,
    payload.e_mail,
    payload.mail,
    extractEmail(allText)
  );

  const interestCandidates = [
    ...splitList(payload.interests),
    ...splitList(payload.interesse),
    ...splitList(payload.service),
    ...splitList(payload.services),
    ...splitList(payload.product),
    ...splitList(payload.products),
    ...splitList(payload.procedure),
    ...splitList(payload.procedimento),
    ...splitList(rawLead.interests),
  ];

  const interests = unique(
    interestCandidates
      .map((item) => item.replace(/^Interesse:\s*/i, "").trim())
      .filter((item) => item.length > 2)
  );

  const preferredDate = firstText(
    payload.preferredDate,
    payload.date,
    payload.data,
    payload.preferenceDate
  );
  const preferredTime = firstText(
    payload.preferredTime,
    payload.time,
    payload.horario,
    payload.preferenceTime
  );
  const preference = [preferredDate, preferredTime].filter(Boolean).join(" ");

  const hasContact = Boolean(name && phone);
  const hasPreference = Boolean(preference);
  const status = normalizeStatus(rawLead, payload, hasContact, hasPreference);

  const agent =
    payload.agent ||
    payload.agentName ||
    rawLead.agent?.name ||
    agentFallback?.name ||
    "";

  const company =
    payload.company ||
    payload.companyName ||
    rawLead.company?.name ||
    agentFallback?.company?.name ||
    "";

  const summary = firstText(
    payload.attendanceSummary,
    payload.resumo,
    payload.summary,
    payload.lastUserMessage,
    rawLead.lastUserMessage,
    rawLead.message
  );

  const createdAt = firstText(
    payload.capturedAt,
    rawLead.capturedAt,
    rawLead.createdAt,
    rawLead.updatedAt
  );

  return {
    id: rawLead.id || `${agentFallback?.id || "lead"}-${index}`,
    sessionId: payload.sessionId || rawLead.sessionId || "",
    name: name || "Cliente sem nome informado",
    phone,
    email,
    interests,
    preference,
    status,
    agent,
    company,
    summary,
    createdAt,
    raw: rawLead,
  };
}

function dedupeLeads(leads) {
  const map = new Map();

  for (const lead of leads) {
    const key =
      lead.sessionId ||
      `${lead.phone || "sem-phone"}:${lead.name}:${lead.agent}:${lead.preference}`;

    const previous = map.get(key);
    if (!previous) {
      map.set(key, lead);
      continue;
    }

    map.set(key, {
      ...previous,
      ...lead,
      name:
        previous.name !== "Cliente sem nome informado" ? previous.name : lead.name,
      phone: previous.phone || lead.phone,
      email: previous.email || lead.email,
      interests: unique([...(previous.interests || []), ...(lead.interests || [])]),
      preference: previous.preference || lead.preference,
      summary: lead.summary || previous.summary,
      status:
        previous.status === "scheduled" || lead.status === "scheduled"
          ? "scheduled"
          : lead.status || previous.status,
    });
  }

  return Array.from(map.values());
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CrmLeadsPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [leads, setLeads] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const storedToken = getStoredToken();
    const storedUser = getStoredUser();

    if (!storedToken) {
      router.push("/login");
      return;
    }

    setToken(storedToken);
    setUser(storedUser);
    loadLeads(storedToken);
  }, [router]);

  async function loadLeads(authToken = token) {
    setLoading(true);
    setError("");

    try {
      const directSources = [];
      const directPaths = ["/crm/leads", "/crmLead/leads", "/leads"];

      for (const path of directPaths) {
        try {
          const data = await apiGet(path, authToken);
          directSources.push(...asArray(data).map((lead, index) => normalizeLead(lead, index)));
        } catch (err) {
          if (err.message === "unauthorized") throw err;
        }
      }

      let allLeads = directSources;

      if (allLeads.length === 0) {
        const agentsData = await apiGet("/agents", authToken);
        const agents = asArray(agentsData);
        const dashboardLeads = [];

        for (const agent of agents) {
          try {
            const dashboard = await apiGet(`/agent-dashboard?id=${agent.id}`, authToken);
            const agentLeads = [
              ...asArray(dashboard?.leads),
              ...asArray(dashboard?.crmLeads),
              ...asArray(dashboard?.data?.leads),
              ...asArray(dashboard?.data?.crmLeads),
            ];

            dashboardLeads.push(
              ...agentLeads.map((lead, index) => normalizeLead(lead, index, agent))
            );
          } catch {
            // Dashboard fallback is best-effort.
          }
        }

        allLeads = dashboardLeads;
      }

      setLeads(
        dedupeLeads(allLeads).sort((a, b) => {
          const da = new Date(a.createdAt || 0).getTime();
          const db = new Date(b.createdAt || 0).getTime();
          return db - da;
        })
      );
    } catch (err) {
      if (err.message === "unauthorized") {
        localStorage.removeItem("maestro_token");
        localStorage.removeItem("token");
        router.push("/login");
        return;
      }

      setError("Nao consegui carregar os leads agora. Verifique se a API esta online.");
    } finally {
      setLoading(false);
    }
  }

  async function updateLeadStatus(lead, status) {
    if (!lead.id || String(lead.id).includes("-")) return;

    try {
      await apiPatch(`/crm/leads/${lead.id}/status`, token, { status });
      await loadLeads(token);
    } catch {
      try {
        await apiPatch(`/crm/leads/${lead.id}`, token, { status });
        await loadLeads(token);
      } catch {
        setError("Nao foi possivel atualizar o status deste lead.");
      }
    }
  }

  const filteredLeads = useMemo(() => {
    if (filter === "all") return leads;
    return leads.filter((lead) => lead.status === filter);
  }, [filter, leads]);

  const stats = useMemo(() => {
    return {
      total: leads.length,
      new: leads.filter((lead) => lead.status === "new").length,
      scheduled: leads.filter((lead) => lead.status === "scheduled").length,
      incomplete: leads.filter((lead) => lead.status === "incomplete").length,
      human: leads.filter((lead) => lead.status === "human").length,
      done: leads.filter((lead) => lead.status === "done").length,
    };
  }, [leads]);

  function logout() {
    localStorage.removeItem("maestro_token");
    localStorage.removeItem("token");
    localStorage.removeItem("authToken");
    localStorage.removeItem("maestro_user");
    localStorage.removeItem("user");
    router.push("/login");
  }

  return (
    <main className="page">
      <nav className="nav">
        <button onClick={() => router.push("/")}>Inicio</button>
        <button onClick={() => router.push("/workforce")}>Area do cliente</button>
        <button className="primary" onClick={() => router.push("/hire")}>
          Criar com Maya
        </button>
        <button onClick={logout}>Sair</button>
      </nav>

      <section className="hero">
        <p>Maestro CRM</p>
        <h1>Leads capturados</h1>
        <span>
          Acompanhe pessoas interessadas, contatos coletados, preferencias e
          proximas acoes comerciais.
        </span>
        {user?.company?.name ? (
          <strong className="tenant">
            {user.company.name}
            {user.company.segment ? ` - ${user.company.segment}` : ""}
          </strong>
        ) : null}
      </section>

      {error ? <div className="alert">{error}</div> : null}

      <section className="stats">
        <Metric title="Total" value={stats.total} />
        <Metric title="Novos" value={stats.new} />
        <Metric title="Agendados" value={stats.scheduled} />
        <Metric title="Incompletos" value={stats.incomplete} />
        <Metric title="Humano" value={stats.human} />
        <Metric title="Finalizados" value={stats.done} />
      </section>

      <section className="filters">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            className={filter === item.key ? "active" : ""}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </section>

      <section className="list">
        {loading ? (
          <div className="empty">Carregando leads...</div>
        ) : filteredLeads.length === 0 ? (
          <div className="empty">
            <h2>Nenhum lead nesta visao</h2>
            <p>
              Quando os funcionarios digitais capturarem contato, interesse ou
              tentativa real de agendamento, eles aparecerao aqui.
            </p>
          </div>
        ) : (
          filteredLeads.map((lead) => (
            <article className="leadCard" key={`${lead.id}-${lead.sessionId}`}>
              <div className="leadTop">
                <div>
                  <h2>{lead.name}</h2>
                  <p>
                    WhatsApp/telefone:{" "}
                    <strong>{lead.phone || "nao informado"}</strong>
                  </p>
                  <p>
                    E-mail: <strong>{lead.email || "opcional, nao informado"}</strong>
                  </p>
                </div>
                <span className={`badge ${statusClass(lead.status)}`}>
                  {statusLabel(lead.status)}
                </span>
              </div>

              <div className="details">
                {lead.interests.length ? (
                  <div>
                    <label>Interesses</label>
                    <div className="chips">
                      {lead.interests.map((interest) => (
                        <span key={interest}>{interest}</span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {lead.preference ? (
                  <p>
                    <label>Preferencia</label>
                    {lead.preference}
                  </p>
                ) : null}

                {lead.summary ? (
                  <p className="summary">
                    <label>Resumo do atendimento</label>
                    {lead.summary}
                  </p>
                ) : null}

                <div className="meta">
                  {lead.agent ? <span>Agente: {lead.agent}</span> : null}
                  {lead.company ? <span>Empresa: {lead.company}</span> : null}
                  {lead.createdAt ? <span>Capturado: {formatDate(lead.createdAt)}</span> : null}
                </div>
              </div>

              <div className="actions">
                <button onClick={() => updateLeadStatus(lead, "done")}>
                  Marcar finalizado
                </button>
                <button onClick={() => updateLeadStatus(lead, "human")}>
                  Precisa humano
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      <style jsx>{`
        .page {
          min-height: 100vh;
          background: #030713;
          color: #f6f7fb;
          padding: 48px 24px 80px;
          font-family: Inter, Arial, sans-serif;
        }

        .nav,
        .hero,
        .stats,
        .filters,
        .list {
          width: min(1120px, 100%);
          margin: 0 auto;
        }

        .nav {
          display: flex;
          gap: 10px;
          align-items: center;
          margin-bottom: 34px;
        }

        button {
          border: 1px solid #293044;
          background: #151a2a;
          color: #fff;
          border-radius: 8px;
          padding: 12px 18px;
          cursor: pointer;
          font-weight: 700;
        }

        button:hover {
          border-color: #3b82f6;
        }

        .primary,
        .filters .active {
          background: #1f63f4;
          border-color: #1f63f4;
        }

        .hero p {
          color: #44a3ff;
          margin: 0 0 12px;
        }

        h1 {
          margin: 0;
          font-size: clamp(42px, 6vw, 68px);
          line-height: 0.96;
          max-width: 820px;
        }

        .hero span {
          display: block;
          max-width: 700px;
          color: #b5bfd4;
          margin-top: 18px;
          font-size: 18px;
          line-height: 1.55;
        }

        .tenant {
          display: inline-block;
          margin-top: 20px;
          padding: 12px 16px;
          border: 1px solid #293044;
          background: #101625;
          border-radius: 8px;
          color: #dbe7ff;
        }

        .alert {
          width: min(1120px, 100%);
          margin: 24px auto;
          background: #351324;
          border: 1px solid #7f1d1d;
          border-radius: 8px;
          padding: 16px 18px;
          color: #ffe4e6;
        }

        .stats {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: 14px;
          margin-top: 36px;
        }

        .metric,
        .leadCard,
        .empty {
          border: 1px solid #252c3f;
          background: #111624;
          border-radius: 10px;
        }

        .metric {
          padding: 20px;
          min-height: 108px;
        }

        .metric span {
          color: #9da8bd;
          font-size: 14px;
        }

        .metric strong {
          display: block;
          margin-top: 12px;
          font-size: 34px;
        }

        .filters {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-top: 28px;
        }

        .list {
          margin-top: 28px;
          display: grid;
          gap: 16px;
        }

        .empty {
          padding: 28px 30px;
        }

        .empty h2 {
          margin: 0 0 10px;
        }

        .empty p {
          margin: 0;
          color: #aeb8ca;
        }

        .leadCard {
          padding: 24px;
        }

        .leadTop {
          display: flex;
          justify-content: space-between;
          gap: 18px;
          align-items: flex-start;
        }

        .leadTop h2 {
          margin: 0 0 10px;
          font-size: 24px;
        }

        .leadTop p,
        .details p {
          margin: 6px 0;
          color: #b8c1d3;
        }

        .badge {
          white-space: nowrap;
          border-radius: 999px;
          padding: 8px 12px;
          font-size: 13px;
          font-weight: 800;
        }

        .badge.ok {
          background: #063f33;
          color: #34d399;
        }

        .badge.warn {
          background: #3e2d08;
          color: #facc15;
        }

        .badge.human {
          background: #3a1f12;
          color: #fb923c;
        }

        .badge.done {
          background: #172554;
          color: #93c5fd;
        }

        .details {
          margin-top: 18px;
          display: grid;
          gap: 14px;
        }

        label {
          display: block;
          color: #44a3ff;
          font-size: 13px;
          margin-bottom: 6px;
        }

        .chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .chips span {
          background: #0f2548;
          border: 1px solid #1d4ed8;
          color: #bfdbfe;
          border-radius: 999px;
          padding: 7px 10px;
          font-size: 13px;
        }

        .summary {
          background: #1b2130;
          border-radius: 8px;
          padding: 14px;
        }

        .meta {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          color: #8d99af;
          font-size: 13px;
        }

        .actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 20px;
        }

        @media (max-width: 860px) {
          .stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .leadTop {
            display: grid;
          }
        }
      `}</style>
    </main>
  );
}

function Metric({ title, value }) {
  return (
    <div className="metric">
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}

