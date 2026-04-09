import { useState } from "react"

const API_URL = "http://localhost:3001/api/claude"

type LeadSource = "Email" | "Upwork" | "LinkedIn" | "WhatsApp"
type LeadClassification = "Hot" | "Warm" | "Cold"
type JobStatus = "Scoping" | "Building" | "Review" | "Delivered" | "Invoiced"

interface Lead {
  id: number
  source: LeadSource
  contact: string
  description: string
  classification: LeadClassification
  escalated: boolean
  advisorResult?: string
  value?: number
  timestamp: Date
}

interface Job {
  id: number
  client: string
  description: string
  status: JobStatus
  value: number
  stack: string[]
  startDate: Date
  updatedDate: Date
}

interface TokenUsage {
  month: string
  spend: number
  budget: number
  breakdown: { project: string; spend: number }[]
}

const SAMPLE_LEADS: Lead[] = [
  {
    id: 1,
    source: "WhatsApp",
    contact: "Fabricator prospect",
    description: "Stainless steel fabrication business — wants lead inbox, website, and bookkeeping assistant. Fleet jobs. Based in Limerick.",
    classification: "Hot",
    escalated: true,
    advisorResult: "High value multi-module project. Scope as three phases: lead system first (quickest win), then site, then bookkeeping. Price at €2,300 total + €100/mo retainer. Get a second meeting this week.",
    value: 2300,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 3),
  },
  {
    id: 2,
    source: "LinkedIn",
    contact: "Unknown",
    description: "Saw your post about automation for small businesses. Would love to chat about what you could do for us.",
    classification: "Warm",
    escalated: false,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24),
  },
]

const SAMPLE_JOBS: Job[] = [
  {
    id: 1,
    client: "Glin Meals on Wheels",
    description: "Full SaaS platform — client management, week planner, delivery sheets, driver routes, billing, analytics dashboard.",
    status: "Building",
    value: 0,
    stack: ["React", "TypeScript", "Supabase", "Vercel"],
    startDate: new Date("2025-11-01"),
    updatedDate: new Date(),
  },
  {
    id: 2,
    client: "Stainless Fabricator",
    description: "Lead inbox system with AI classification, website, and bookkeeping assistant.",
    status: "Scoping",
    value: 2300,
    stack: ["React", "n8n", "Supabase", "Claude API"],
    startDate: new Date(),
    updatedDate: new Date(),
  },
]

const SAMPLE_USAGE: TokenUsage = {
  month: "April 2026",
  spend: 8.40,
  budget: 50,
  breakdown: [
    { project: "Meals on Wheels", spend: 3.20 },
    { project: "ion-advisor-test", spend: 4.10 },
    { project: "Other", spend: 1.10 },
  ],
}

const LEAD_ADVISOR_PROMPT = `You are a business advisor for Íon, a one-person software and automation consultancy run by John in Ireland.
John builds SaaS products, automation systems, and AI-powered tools for SMEs.
Analyse this inbound lead and provide:
1. Classification: Hot, Warm, or Cold
2. Estimated project value in euros
3. Recommended next action (1-2 sentences)
If the lead is high value (€1000+) or complex, include HIGH_VALUE in your response.
If key info is missing, include UNCERTAIN.
Respond in JSON: { classification, value, recommendation, notes }`

const CLAUDE_ADVISOR_PROMPT = `You are a technical advisor for Íon, a software and automation consultancy.
Given a job description, recommend:
1. Which Claude model to use (Sonnet for execution, Opus for complex reasoning, Haiku for simple/cheap tasks)
2. Which tool or pattern (Claude Code, API + advisor pattern, n8n automation, Supabase Edge Function, React frontend)
3. Estimated API cost in euros for the build phase
4. One sentence on the key technical risk
Be concise and practical. Respond in JSON: { model, tools, estimated_cost, risk, summary }`

const STATUS_COLORS: Record<JobStatus, { bg: string; color: string }> = {
  Scoping:   { bg: "#E6F1FB", color: "#0C447C" },
  Building:  { bg: "#FAEEDA", color: "#633806" },
  Review:    { bg: "#EEEDFE", color: "#3C3489" },
  Delivered: { bg: "#EAF3DE", color: "#27500A" },
  Invoiced:  { bg: "#F1EFE8", color: "#444441" },
}

const SOURCE_COLORS: Record<LeadSource, { bg: string; color: string }> = {
  Email:    { bg: "#E6F1FB", color: "#0C447C" },
  Upwork:   { bg: "#EAF3DE", color: "#27500A" },
  LinkedIn: { bg: "#EEEDFE", color: "#3C3489" },
  WhatsApp: { bg: "#E1F5EE", color: "#085041" },
}

const CLASS_COLORS: Record<LeadClassification, { bg: string; color: string }> = {
  Hot:  { bg: "#FCEBEB", color: "#A32D2D" },
  Warm: { bg: "#FAEEDA", color: "#633806" },
  Cold: { bg: "#E6F1FB", color: "#0C447C" },
}

function Badge({ label, colors }: { label: string; colors: { bg: string; color: string } }) {
  return (
    <span style={{ fontSize: 11, fontWeight: 500, padding: "3px 9px", borderRadius: 20, background: colors.bg, color: colors.color }}>
      {label}
    </span>
  )
}

function timeAgo(date: Date): string {
  const mins = Math.floor((Date.now() - date.getTime()) / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

async function callClaude(systemPrompt: string, userMessage: string): Promise<string> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  const data = await res.json()
  return data.content.map((b: { text?: string }) => b.text || "").join("")
}

type Tab = "leads" | "jobs" | "advisor" | "usage"

export default function IonOS() {
  const [tab, setTab] = useState<Tab>("leads")
  const [leads, setLeads] = useState<Lead[]>(SAMPLE_LEADS)
  const [jobs, setJobs] = useState<Job[]>(SAMPLE_JOBS)
  const [activeLead, setActiveLead] = useState<number>(1)
  const [activeJob, setActiveJob] = useState<number>(1)
  const [leadInput, setLeadInput] = useState("")
  const [leadSource, setLeadSource] = useState<LeadSource>("Email")
  const [leadRunning, setLeadRunning] = useState(false)
  const [advisorInput, setAdvisorInput] = useState("")
  const [advisorResult, setAdvisorResult] = useState<Record<string, string> | null>(null)
  const [advisorRunning, setAdvisorRunning] = useState(false)
  const [newJob, setNewJob] = useState({ client: "", description: "", value: "", stack: "" })
  const [error, setError] = useState("")

  const usage = SAMPLE_USAGE
  const usagePct = Math.round((usage.spend / usage.budget) * 100)

  async function runLeadAdvisor() {
    if (!leadInput.trim() || leadRunning) return
    setLeadRunning(true)
    setError("")
    try {
      const raw = await callClaude(LEAD_ADVISOR_PROMPT, leadInput)
      const clean = raw.replace(/```json|```/g, "").trim()
      const parsed = JSON.parse(clean)
      const escalated = ["HIGH_VALUE", "UNCERTAIN"].some(t => raw.toUpperCase().includes(t))
      const lead: Lead = {
        id: Date.now(),
        source: leadSource,
        contact: "New lead",
        description: leadInput,
        classification: (["Hot", "Warm", "Cold"].includes(parsed.classification) ? parsed.classification : "Warm") as LeadClassification,
        escalated,
        advisorResult: parsed.recommendation,
        value: parsed.value || undefined,
        timestamp: new Date(),
      }
      setLeads(prev => [lead, ...prev])
      setActiveLead(lead.id)
      setLeadInput("")
    } catch {
      setError("Proxy not running — start server.js in a second terminal")
    } finally {
      setLeadRunning(false)
    }
  }

  async function runClaudeAdvisor() {
    if (!advisorInput.trim() || advisorRunning) return
    setAdvisorRunning(true)
    setError("")
    try {
      const raw = await callClaude(CLAUDE_ADVISOR_PROMPT, advisorInput)
      const clean = raw.replace(/```json|```/g, "").trim()
      const parsed = JSON.parse(clean)
      setAdvisorResult(parsed)
    } catch {
      setError("Proxy not running — start server.js in a second terminal")
    } finally {
      setAdvisorRunning(false)
    }
  }

  function addJob() {
    if (!newJob.client || !newJob.description) return
    const job: Job = {
      id: Date.now(),
      client: newJob.client,
      description: newJob.description,
      status: "Scoping",
      value: parseFloat(newJob.value) || 0,
      stack: newJob.stack.split(",").map(s => s.trim()).filter(Boolean),
      startDate: new Date(),
      updatedDate: new Date(),
    }
    setJobs(prev => [job, ...prev])
    setActiveJob(job.id)
    setNewJob({ client: "", description: "", value: "", stack: "" })
  }

  function advanceJob(id: number) {
    const order: JobStatus[] = ["Scoping", "Building", "Review", "Delivered", "Invoiced"]
    setJobs(prev => prev.map(j => {
      if (j.id !== id) return j
      const idx = order.indexOf(j.status)
      if (idx === order.length - 1) return j
      return { ...j, status: order[idx + 1], updatedDate: new Date() }
    }))
  }

  const selectedLead = leads.find(l => l.id === activeLead)
  const selectedJob = jobs.find(j => j.id === activeJob)

  const TAB_STYLE = (t: Tab) => ({
    padding: "6px 14px",
    fontSize: 13,
    fontWeight: 500,
    borderRadius: 8,
    border: "none",
    cursor: "pointer",
    background: tab === t ? "#1D9E75" : "transparent",
    color: tab === t ? "#04342C" : "#888780",
  })

  const INPUT_STYLE = {
    width: "100%", fontSize: 13, fontFamily: "inherit",
    padding: "9px 12px", background: "#1a1a1a", border: "0.5px solid #2a2a2a",
    borderRadius: 8, color: "#e0e0e0", outline: "none",
  }

  const CARD = {
    background: "#111111", border: "0.5px solid #222222",
    borderRadius: 12, padding: 16, marginBottom: 12,
  }

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif", maxWidth: 960, margin: "0 auto", padding: "24px 20px", background: "#0a0a0a", minHeight: "100vh", color: "#e0e0e0" }}>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: -0.5 }}>
          <span style={{ color: "#1D9E75" }}>Í</span>on OS
        </div>
        <div style={{ display: "flex", gap: 4, background: "#111", borderRadius: 10, padding: 4 }}>
          {(["leads", "jobs", "advisor", "usage"] as Tab[]).map(t => (
            <button key={t} style={TAB_STYLE(t)} onClick={() => setTab(t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: "#444" }}>John · Íon</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 24 }}>
        {[
          { label: "Active jobs", value: jobs.filter(j => j.status !== "Invoiced").length },
          { label: "Pipeline value", value: `€${jobs.reduce((s, j) => s + j.value, 0).toLocaleString()}` },
          { label: "Hot leads", value: leads.filter(l => l.classification === "Hot").length },
          { label: "API spend", value: `€${usage.spend.toFixed(2)}` },
        ].map(s => (
          <div key={s.label} style={{ background: "#111", borderRadius: 8, padding: "12px 14px", border: "0.5px solid #1e1e1e" }}>
            <div style={{ fontSize: 12, color: "#555", marginBottom: 4 }}>{s.label}</div>
            <div style={{ fontSize: 22, fontWeight: 500, color: "#e0e0e0" }}>{s.value}</div>
          </div>
        ))}
      </div>

      {error && <div style={{ fontSize: 12, color: "#F09595", marginBottom: 12 }}>{error}</div>}

      {tab === "leads" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 12 }}>
          <div>
            {leads.map(l => (
              <div key={l.id} onClick={() => setActiveLead(l.id)} style={{
                ...CARD, cursor: "pointer",
                border: `0.5px solid ${l.id === activeLead ? "#1D9E75" : "#222"}`,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <Badge label={l.source} colors={SOURCE_COLORS[l.source]} />
                  <Badge label={l.classification} colors={CLASS_COLORS[l.classification]} />
                  {l.escalated && <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 20, background: "#EEEDFE", color: "#3C3489", marginLeft: "auto" }}>Opus</span>}
                </div>
                <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 2 }}>{l.contact}</div>
                <div style={{ fontSize: 12, color: "#555" }}>{timeAgo(l.timestamp)}{l.value ? ` · €${l.value.toLocaleString()}` : ""}</div>
                <div style={{ fontSize: 12, color: "#444", marginTop: 6, lineHeight: 1.5 }}>{l.description.slice(0, 80)}...</div>
              </div>
            ))}

            <div style={CARD}>
              <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 10 }}>New lead</div>
              <select value={leadSource} onChange={e => setLeadSource(e.target.value as LeadSource)}
                style={{ ...INPUT_STYLE, marginBottom: 8 }}>
                {(["Email", "Upwork", "LinkedIn", "WhatsApp"] as LeadSource[]).map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <textarea value={leadInput} onChange={e => setLeadInput(e.target.value)}
                placeholder="Paste the message or describe the lead..."
                style={{ ...INPUT_STYLE, height: 80, resize: "none", lineHeight: 1.5, marginBottom: 8 }} />
              <button onClick={runLeadAdvisor} disabled={leadRunning || !leadInput.trim()}
                style={{ width: "100%", padding: "9px 0", fontSize: 13, fontWeight: 500, borderRadius: 8, background: leadRunning ? "#0F6E56" : "#1D9E75", color: "#04342C", border: "none", cursor: "pointer" }}>
                {leadRunning ? "Analysing..." : "Run lead advisor"}
              </button>
            </div>
          </div>

          {selectedLead && (
            <div style={CARD}>
              <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                <Badge label={selectedLead.source} colors={SOURCE_COLORS[selectedLead.source]} />
                <Badge label={selectedLead.classification} colors={CLASS_COLORS[selectedLead.classification]} />
                {selectedLead.escalated && <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 20, background: "#EEEDFE", color: "#3C3489" }}>Escalated to Opus</span>}
                {selectedLead.value && <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 20, background: "#E1F5EE", color: "#085041", marginLeft: "auto" }}>€{selectedLead.value.toLocaleString()}</span>}
              </div>
              <div style={{ fontSize: 13, color: "#888", fontStyle: "italic", lineHeight: 1.6, paddingBottom: 14, marginBottom: 14, borderBottom: "0.5px solid #1e1e1e" }}>
                "{selectedLead.description}"
              </div>
              {selectedLead.advisorResult && (
                <div style={{ background: "#0d1f17", borderRadius: 8, padding: "12px 14px", border: "0.5px solid #0F6E56" }}>
                  <div style={{ fontSize: 11, fontWeight: 500, color: "#1D9E75", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>Recommendation</div>
                  <div style={{ fontSize: 13, color: "#9FE1CB", lineHeight: 1.6 }}>{selectedLead.advisorResult}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "jobs" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 12 }}>
          <div>
            {jobs.map(j => (
              <div key={j.id} onClick={() => setActiveJob(j.id)} style={{
                ...CARD, cursor: "pointer",
                border: `0.5px solid ${j.id === activeJob ? "#1D9E75" : "#222"}`,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <Badge label={j.status} colors={STATUS_COLORS[j.status]} />
                  {j.value > 0 && <span style={{ fontSize: 11, color: "#555", marginLeft: "auto" }}>€{j.value.toLocaleString()}</span>}
                </div>
                <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 2 }}>{j.client}</div>
                <div style={{ fontSize: 12, color: "#555" }}>Updated {timeAgo(j.updatedDate)}</div>
              </div>
            ))}

            <div style={CARD}>
              <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 10 }}>Add job</div>
              {[
                { key: "client", placeholder: "Client name" },
                { key: "description", placeholder: "What are you building?" },
                { key: "value", placeholder: "Value (€)" },
                { key: "stack", placeholder: "Stack (comma separated)" },
              ].map(f => (
                <input key={f.key} value={newJob[f.key as keyof typeof newJob]}
                  onChange={e => setNewJob(p => ({ ...p, [f.key]: e.target.value }))}
                  placeholder={f.placeholder}
                  style={{ ...INPUT_STYLE, marginBottom: 8 }} />
              ))}
              <button onClick={addJob}
                style={{ width: "100%", padding: "9px 0", fontSize: 13, fontWeight: 500, borderRadius: 8, background: "#1D9E75", color: "#04342C", border: "none", cursor: "pointer" }}>
                Add job
              </button>
            </div>
          </div>

          {selectedJob && (
            <div style={CARD}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <Badge label={selectedJob.status} colors={STATUS_COLORS[selectedJob.status]} />
                {selectedJob.value > 0 && <span style={{ fontSize: 12, color: "#1D9E75", marginLeft: "auto" }}>€{selectedJob.value.toLocaleString()}</span>}
              </div>
              <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 6 }}>{selectedJob.client}</div>
              <div style={{ fontSize: 13, color: "#666", lineHeight: 1.6, marginBottom: 16 }}>{selectedJob.description}</div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                {selectedJob.stack.map(s => (
                  <span key={s} style={{ fontSize: 11, padding: "3px 9px", borderRadius: 20, background: "#1a1a1a", color: "#666", border: "0.5px solid #2a2a2a" }}>{s}</span>
                ))}
              </div>

              <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
                {(["Scoping", "Building", "Review", "Delivered", "Invoiced"] as JobStatus[]).map(s => (
                  <div key={s} style={{
                    flex: 1, height: 4, borderRadius: 2,
                    background: ["Scoping", "Building", "Review", "Delivered", "Invoiced"].indexOf(s) <=
                      ["Scoping", "Building", "Review", "Delivered", "Invoiced"].indexOf(selectedJob.status)
                      ? "#1D9E75" : "#1e1e1e"
                  }} />
                ))}
              </div>

              {selectedJob.status !== "Invoiced" && (
                <button onClick={() => advanceJob(selectedJob.id)}
                  style={{ width: "100%", padding: "9px 0", fontSize: 13, fontWeight: 500, borderRadius: 8, background: "#0d1f17", color: "#1D9E75", border: "0.5px solid #0F6E56", cursor: "pointer" }}>
                  Move to {(["Scoping", "Building", "Review", "Delivered", "Invoiced"])[
                    ["Scoping", "Building", "Review", "Delivered", "Invoiced"].indexOf(selectedJob.status) + 1
                  ]}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "advisor" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={CARD}>
            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 10 }}>Describe the job</div>
            <textarea value={advisorInput} onChange={e => setAdvisorInput(e.target.value)}
              placeholder="e.g. Build a lead intake system for a trades business that classifies inbound emails and recommends responses..."
              style={{ ...INPUT_STYLE, height: 140, resize: "none", lineHeight: 1.5, marginBottom: 10 }} />
            <button onClick={runClaudeAdvisor} disabled={advisorRunning || !advisorInput.trim()}
              style={{ width: "100%", padding: "9px 0", fontSize: 13, fontWeight: 500, borderRadius: 8, background: advisorRunning ? "#0F6E56" : "#1D9E75", color: "#04342C", border: "none", cursor: "pointer" }}>
              {advisorRunning ? "Thinking..." : "Get Claude recommendation"}
            </button>
          </div>

          {advisorResult && (
            <div style={CARD}>
              <div style={{ fontSize: 11, fontWeight: 500, color: "#1D9E75", marginBottom: 14, textTransform: "uppercase", letterSpacing: "0.04em" }}>Recommendation</div>
              {[
                { label: "Model", value: advisorResult.model },
                { label: "Tools", value: advisorResult.tools },
                { label: "Est. API cost", value: advisorResult.estimated_cost },
                { label: "Key risk", value: advisorResult.risk },
              ].map(r => (
                <div key={r.label} style={{ background: "#0a0a0a", borderRadius: 8, padding: "10px 12px", marginBottom: 8, border: "0.5px solid #1a1a1a" }}>
                  <div style={{ fontSize: 11, color: "#555", marginBottom: 3 }}>{r.label}</div>
                  <div style={{ fontSize: 13, color: "#e0e0e0" }}>{r.value}</div>
                </div>
              ))}
              {advisorResult.summary && (
                <div style={{ fontSize: 13, color: "#666", lineHeight: 1.6, marginTop: 8, paddingTop: 8, borderTop: "0.5px solid #1e1e1e" }}>
                  {advisorResult.summary}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "usage" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div style={CARD}>
              <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 16 }}>{usage.month}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 12 }}>
                <span style={{ fontSize: 32, fontWeight: 500, color: "#1D9E75" }}>€{usage.spend.toFixed(2)}</span>
                <span style={{ fontSize: 14, color: "#444" }}>/ €{usage.budget}</span>
              </div>
              <div style={{ height: 6, background: "#1a1a1a", borderRadius: 3, marginBottom: 6 }}>
                <div style={{ height: "100%", width: `${usagePct}%`, background: usagePct > 80 ? "#E24B4A" : "#1D9E75", borderRadius: 3 }} />
              </div>
              <div style={{ fontSize: 12, color: "#444" }}>{usagePct}% of monthly budget used</div>
            </div>

            <div style={CARD}>
              <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 14 }}>By project</div>
              {usage.breakdown.map(b => (
                <div key={b.project} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span style={{ color: "#888" }}>{b.project}</span>
                    <span style={{ color: "#e0e0e0" }}>€{b.spend.toFixed(2)}</span>
                  </div>
                  <div style={{ height: 4, background: "#1a1a1a", borderRadius: 2 }}>
                    <div style={{ height: "100%", width: `${Math.round((b.spend / usage.spend) * 100)}%`, background: "#1D9E75", borderRadius: 2 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={CARD}>
            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 12 }}>Budget health</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {[
                { label: "Daily avg", value: `€${(usage.spend / 9).toFixed(2)}` },
                { label: "Projected month", value: `€${((usage.spend / 9) * 30).toFixed(2)}` },
                { label: "Remaining", value: `€${(usage.budget - usage.spend).toFixed(2)}` },
              ].map(s => (
                <div key={s.label} style={{ background: "#0a0a0a", borderRadius: 8, padding: "10px 12px", border: "0.5px solid #1a1a1a" }}>
                  <div style={{ fontSize: 11, color: "#555", marginBottom: 4 }}>{s.label}</div>
                  <div style={{ fontSize: 18, fontWeight: 500 }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
