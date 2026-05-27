"use client";

import { useEffect, useMemo, useState } from "react";
import { storageBucket, supabase } from "../lib/supabase";

const standardSteps = [
  "Job Mix Design",
  "สำรวจหน้างาน + เตรียมพื้นที่",
  "งาน Recycling (ถ้ามี)",
  "งาน Tack / Prime Coat",
  "งานผิว AC Binder",
  "งานผิว AC Wearing",
  "งานตีเส้น",
  "ทดสอบก่อนส่งงาน",
  "การส่งงาน"
];

const sampleProjects = [
  {
    id: "sample-1",
    code: "P-2569-001",
    name: "งานปรับปรุงถนน AC บ้านคลอง",
    owner: "อบต.ตัวอย่าง",
    location: "อ.บางระกำ จ.พิษณุโลก",
    work_type: "Asphaltic Concrete",
    status: "กำลังดำเนินการ",
    start_date: "27/05/2569",
    end_date: "25/06/2569",
    engineer: "ช่างเอก",
    foreman: "หัวหน้าหน้างาน สมชาย",
    risk: "ฝนช่วงบ่าย",
    today_note: "ปู Tack Coat แล้ว 1.2 กม. เตรียมปู AC พรุ่งนี้",
    progress: 42,
    project_steps: standardSteps.map((name, index) => ({
      id: `sample-step-${index}`,
      name,
      step_order: index + 1,
      percent: index < 3 ? 100 : index === 3 ? 70 : 0,
      updated_label: index < 4 ? "01/06/2569" : "-"
    })),
    daily_reports: [
      {
        id: "sample-daily-1",
        report_date: "01/06/2569",
        reporter_name: "ช่างเอก",
        work: "Tack Coat",
        quantity: "1.2 กม.",
        manpower: 12,
        machines: "Distributor, Roller, Dump 4 คัน",
        fuel_liters: 180,
        issue: "ฝนช่วงบ่าย",
        photo_count: 8,
        absences: [{ person_name: "วิทยา", reason: "ลาป่วย" }],
        maintenance_logs: [
          {
            machine: "Roller 10T",
            problem: "ตรวจเช็กระบบสั่น",
            status: "ใช้งานได้",
            site: "บ้านคลอง กม. 1+200"
          }
        ],
        attachments: []
      }
    ],
    attachments: []
  }
];

function emptyProjectCode(projects) {
  return `P-2569-${String(projects.length + 1).padStart(3, "0")}`;
}

export default function RoadTrackingWebApp() {
  const [projects, setProjects] = useState(sampleProjects);
  const [selectedId, setSelectedId] = useState(sampleProjects[0].id);
  const [activeTab, setActiveTab] = useState("daily");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [dailyFiles, setDailyFiles] = useState([]);
  const [docFiles, setDocFiles] = useState([]);

  const selected = projects.find((project) => project.id === selectedId) || projects[0];
  const averageProgress = projects.length
    ? Math.round(projects.reduce((sum, project) => sum + project.progress, 0) / projects.length)
    : 0;

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const text = `${project.code} ${project.name} ${project.owner} ${project.location} ${project.work_type}`.toLowerCase();
      const matchesText = text.includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || project.status === statusFilter;
      return matchesText && matchesStatus;
    });
  }, [projects, search, statusFilter]);

  const maintenanceItems = useMemo(() => {
    return projects.flatMap((project) =>
      (project.daily_reports || []).flatMap((daily) =>
        (daily.maintenance_logs || []).map((log) => ({
          ...log,
          project_name: project.name,
          project_code: project.code,
          report_date: daily.report_date,
          work: daily.work
        }))
      )
    );
  }, [projects]);

  useEffect(() => {
    loadProjects();
  }, []);

  async function loadProjects() {
    if (!supabase) return;

    setLoading(true);
    const { data, error } = await supabase
      .from("projects")
      .select(
        "*, project_steps(*), daily_reports(*, absences(*), maintenance_logs(*), attachments(*)), attachments(*)"
      )
      .order("created_at", { ascending: false });

    setLoading(false);

    if (error) {
      setMessage(`โหลดข้อมูลไม่สำเร็จ: ${error.message}`);
      return;
    }

    const normalized = (data || []).map((project) => ({
      ...project,
      project_steps: [...(project.project_steps || [])].sort((a, b) => a.step_order - b.step_order),
      daily_reports: [...(project.daily_reports || [])].sort((a, b) =>
        String(b.created_at || "").localeCompare(String(a.created_at || ""))
      )
    }));
    setProjects(normalized);
    setSelectedId((current) => normalized.find((project) => project.id === current)?.id || normalized[0]?.id || "");
  }

  async function createProject(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("ยังไม่ได้ตั้งค่า Supabase ใน .env.local");
      return;
    }

    const form = new FormData(event.currentTarget);
    const projectPayload = {
      code: form.get("code") || emptyProjectCode(projects),
      name: form.get("name"),
      owner: form.get("owner"),
      location: form.get("location"),
      work_type: form.get("work_type"),
      status: form.get("status"),
      start_date: form.get("start_date"),
      end_date: form.get("end_date"),
      engineer: form.get("engineer"),
      foreman: form.get("foreman"),
      risk: form.get("risk"),
      today_note: form.get("today_note")
    };

    const { data: project, error } = await supabase.from("projects").insert(projectPayload).select().single();
    if (error) {
      setMessage(`เพิ่มโครงการไม่สำเร็จ: ${error.message}`);
      return;
    }

    const steps = standardSteps.map((name, index) => ({
      project_id: project.id,
      step_order: index + 1,
      name
    }));
    await supabase.from("project_steps").insert(steps);
    setMessage("เพิ่มโครงการแล้ว");
    setProjectFormOpen(false);
    event.currentTarget.reset();
    await loadProjects();
    setSelectedId(project.id);
  }

  async function updateStep(step, percent) {
    if (!supabase) {
      setMessage("ต้องตั้งค่า Supabase ก่อนบันทึกข้อมูลร่วมกัน");
      return;
    }

    const value = Number(percent);
    const { error } = await supabase
      .from("project_steps")
      .update({ percent: value, updated_label: "วันนี้" })
      .eq("id", step.id);

    if (error) {
      setMessage(`อัปเดตขั้นตอนไม่สำเร็จ: ${error.message}`);
      return;
    }

    const nextSteps = selected.project_steps.map((item) =>
      item.id === step.id ? { ...item, percent: value, updated_label: "วันนี้" } : item
    );
    const progress = Math.round(nextSteps.reduce((sum, item) => sum + item.percent, 0) / nextSteps.length);
    await supabase.from("projects").update({ progress }).eq("id", selected.id);
    await loadProjects();
  }

  async function uploadFiles(files, basePath) {
    if (!files.length) return [];

    const uploaded = [];
    for (const file of files) {
      const safeName = file.name.replace(/[^\w.\-ก-๙]/g, "_");
      const path = `${basePath}/${crypto.randomUUID()}-${safeName}`;
      const { error } = await supabase.storage.from(storageBucket).upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from(storageBucket).getPublicUrl(path);
      uploaded.push({
        file_name: file.name,
        file_path: path,
        file_url: data.publicUrl,
        mime_type: file.type,
        file_size: file.size
      });
    }
    return uploaded;
  }

  async function createDailyReport(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("ยังไม่ได้ตั้งค่า Supabase ใน .env.local");
      return;
    }

    const form = new FormData(event.currentTarget);
    const { data: daily, error } = await supabase
      .from("daily_reports")
      .insert({
        project_id: selected.id,
        report_date: form.get("report_date") || "วันนี้",
        reporter_name: form.get("reporter_name"),
        work: form.get("work"),
        quantity: form.get("quantity"),
        manpower: Number(form.get("manpower") || 0),
        machines: form.get("machines"),
        fuel_liters: Number(form.get("fuel_liters") || 0),
        issue: form.get("issue"),
        photo_count: dailyFiles.length
      })
      .select()
      .single();

    if (error) {
      setMessage(`บันทึกรายงานไม่สำเร็จ: ${error.message}`);
      return;
    }

    const absences = String(form.get("absences") || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [person, ...reason] = line.split("-");
        return {
          daily_report_id: daily.id,
          person_name: person.trim(),
          reason: reason.join("-").trim()
        };
      });
    if (absences.length) await supabase.from("absences").insert(absences);

    const machine = form.get("maintenance_machine");
    if (machine) {
      await supabase.from("maintenance_logs").insert({
        daily_report_id: daily.id,
        project_id: selected.id,
        machine,
        problem: form.get("maintenance_problem"),
        status: form.get("maintenance_status"),
        site: form.get("maintenance_site")
      });
    }

    try {
      const uploaded = await uploadFiles(dailyFiles, `${selected.id}/daily/${daily.id}`);
      if (uploaded.length) {
        await supabase.from("attachments").insert(
          uploaded.map((file) => ({
            ...file,
            project_id: selected.id,
            daily_report_id: daily.id,
            category: "รูปหน้างาน"
          }))
        );
      }
    } catch (uploadError) {
      setMessage(`บันทึกรายงานแล้ว แต่อัปโหลดไฟล์ไม่สำเร็จ: ${uploadError.message}`);
    }

    setDailyFiles([]);
    event.currentTarget.reset();
    setMessage("บันทึก Daily Report แล้ว");
    await loadProjects();
  }

  async function addProjectDocs(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("ยังไม่ได้ตั้งค่า Supabase ใน .env.local");
      return;
    }

    const form = new FormData(event.currentTarget);
    const category = form.get("category") || "เอกสารแนบ";
    const manualName = form.get("manual_name");

    try {
      const uploaded = await uploadFiles(docFiles, `${selected.id}/docs`);
      const rows = uploaded.map((file) => ({ ...file, project_id: selected.id, category }));
      if (manualName) {
        rows.push({
          project_id: selected.id,
          category,
          file_name: manualName,
          file_path: `manual/${selected.id}/${manualName}`,
          file_url: ""
        });
      }
      if (rows.length) await supabase.from("attachments").insert(rows);
      setDocFiles([]);
      event.currentTarget.reset();
      setMessage("บันทึกเอกสารแนบแล้ว");
      await loadProjects();
    } catch (error) {
      setMessage(`แนบเอกสารไม่สำเร็จ: ${error.message}`);
    }
  }

  return (
    <main className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">Road Construction Control Center</p>
          <h1>ระบบติดตามงานถนนรายวัน</h1>
          <p className="muted">เว็บแอปสำหรับแชร์ให้พนักงานอัปเดตข้อมูลจากหน้างาน</p>
        </div>
        <button className="primary" onClick={() => setProjectFormOpen((open) => !open)}>
          + เพิ่มโครงการ
        </button>
      </header>

      {!supabase && (
        <section className="notice">
          ยังไม่ได้ตั้งค่า Supabase ตอนนี้จะแสดงข้อมูลตัวอย่างเท่านั้น ใส่ค่าใน <code>.env.local</code> แล้วรันใหม่เพื่อใช้ข้อมูลร่วมกันจริง
        </section>
      )}
      {message && <section className="notice">{message}</section>}

      <section className="stats">
        <Stat label="โครงการทั้งหมด" value={projects.length} />
        <Stat label="ความคืบหน้าเฉลี่ย" value={`${averageProgress}%`} />
        <Stat label="Daily Report" value={projects.reduce((sum, project) => sum + (project.daily_reports?.length || 0), 0)} />
        <Stat label="ซ่อมบำรุง" value={maintenanceItems.length} />
      </section>

      {projectFormOpen && (
        <form className="panel form-grid" onSubmit={createProject}>
          <Input name="code" label="รหัสโครงการ" placeholder={emptyProjectCode(projects)} />
          <Input name="name" label="ชื่อโครงการ" required />
          <Input name="owner" label="เจ้าของงาน" />
          <Input name="location" label="สถานที่" />
          <Input name="work_type" label="ประเภทงาน" placeholder="Asphaltic Concrete" />
          <Select name="status" label="สถานะ" options={["กำลังดำเนินการ", "เร่งงาน", "รอตรวจรับ", "เสร็จสิ้น"]} />
          <Input name="start_date" label="วันเริ่ม" />
          <Input name="end_date" label="วันสิ้นสุด" />
          <Input name="engineer" label="ผู้ควบคุมงาน" />
          <Input name="foreman" label="หัวหน้าหน้างาน" />
          <Input name="risk" label="ประเด็นวันนี้" />
          <TextArea name="today_note" label="Daily Update ล่าสุด" />
          <button className="primary span-2" type="submit">บันทึกโครงการ</button>
        </form>
      )}

      <section className="workspace">
        <aside className="panel">
          <div className="filters">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาโครงการ" />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">ทั้งหมด</option>
              <option>กำลังดำเนินการ</option>
              <option>เร่งงาน</option>
              <option>รอตรวจรับ</option>
              <option>เสร็จสิ้น</option>
            </select>
          </div>

          <div className="project-list">
            {filteredProjects.map((project) => (
              <button
                className={`project-button ${project.id === selected?.id ? "active" : ""}`}
                key={project.id}
                onClick={() => setSelectedId(project.id)}
              >
                <strong>{project.name}</strong>
                <span>{project.owner}</span>
                <Progress value={project.progress} />
                <small>{project.location}</small>
              </button>
            ))}
          </div>
        </aside>

        <section className="detail">
          {selected && (
            <>
              <section className="panel summary">
                <div className="split">
                  <div>
                    <h2>{selected.name}</h2>
                    <p className="muted">{selected.code} · {selected.work_type}</p>
                  </div>
                  <span className="badge">{selected.status}</span>
                </div>
                <Progress value={selected.progress} />
                <div className="info-grid">
                  <Info label="ผู้ควบคุมงาน" value={selected.engineer || "-"} />
                  <Info label="หัวหน้าหน้างาน" value={selected.foreman || "-"} />
                  <Info label="ประเด็นวันนี้" value={selected.risk || "-"} />
                </div>
                <div className="note">{selected.today_note || "ยังไม่มี Daily Update"}</div>
              </section>

              <nav className="tabs">
                {[
                  ["steps", "ขั้นตอนงาน"],
                  ["daily", "รายงานรายวัน"],
                  ["docs", "เอกสาร/รูปภาพ"],
                  ["maintenance", "ซ่อมบำรุง"]
                ].map(([id, label]) => (
                  <button className={activeTab === id ? "active" : ""} key={id} onClick={() => setActiveTab(id)}>
                    {label}
                  </button>
                ))}
              </nav>

              {activeTab === "steps" && <Steps project={selected} onUpdate={updateStep} />}
              {activeTab === "daily" && (
                <DailyReports
                  project={selected}
                  files={dailyFiles}
                  setFiles={setDailyFiles}
                  onSubmit={createDailyReport}
                />
              )}
              {activeTab === "docs" && (
                <Docs project={selected} files={docFiles} setFiles={setDocFiles} onSubmit={addProjectDocs} />
              )}
              {activeTab === "maintenance" && <Maintenance items={maintenanceItems} />}
            </>
          )}
          {!selected && (
            <section className="panel empty">
              ยังไม่มีโครงการในฐานข้อมูล กดปุ่ม “+ เพิ่มโครงการ” ด้านบนเพื่อสร้างโครงการจริงก่อน แล้วระบบจะสร้างขั้นตอนงานเป็น UUID ที่ Supabase ใช้งานได้
            </section>
          )}
        </section>
      </section>

      {loading && <div className="loading">กำลังโหลดข้อมูล...</div>}
    </main>
  );
}

function Stat({ label, value }) {
  return (
    <section className="stat">
      <p>{label}</p>
      <strong>{value}</strong>
    </section>
  );
}

function Progress({ value }) {
  return (
    <div className="progress">
      <div style={{ width: `${value || 0}%` }} />
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="info">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

function Input({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

function TextArea({ label, ...props }) {
  return (
    <label className="field span-2">
      <span>{label}</span>
      <textarea {...props} />
    </label>
  );
}

function Select({ label, options, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select {...props}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function Steps({ project, onUpdate }) {
  return (
    <section className="panel list">
      {project.project_steps?.map((step) => (
        <article className="step" key={step.id}>
          <div>
            <strong>{step.step_order}. {step.name}</strong>
            <small>อัปเดตล่าสุด: {step.updated_label || "-"}</small>
          </div>
          <Progress value={step.percent} />
          <strong>{step.percent}%</strong>
          <select value={step.percent} onChange={(event) => onUpdate(step, event.target.value)}>
            {[0, 25, 50, 75, 100].map((value) => (
              <option key={value} value={value}>{value}%</option>
            ))}
          </select>
        </article>
      ))}
    </section>
  );
}

function DailyReports({ project, files, setFiles, onSubmit }) {
  return (
    <section className="panel list">
      <form className="daily-form" onSubmit={onSubmit}>
        <h3>เพิ่ม Daily Report</h3>
        <div className="form-grid">
          <Input name="report_date" label="วันที่" placeholder="02/06/2569" />
          <Input name="reporter_name" label="ผู้บันทึก" placeholder="ชื่อพนักงาน" />
          <Input name="work" label="งานที่ทำ" required />
          <Input name="quantity" label="ปริมาณงาน" />
          <Input name="manpower" label="แรงงาน (คน)" type="number" min="0" defaultValue="0" />
          <Input name="fuel_liters" label="น้ำมันที่ใช้ (ลิตร)" type="number" min="0" defaultValue="0" />
          <Input name="machines" label="เครื่องจักร" />
          <Input name="issue" label="ปัญหา" />
          <TextArea name="absences" label="รายชื่อคนขาดงานและสาเหตุ" placeholder={"สมชาย - ลาป่วย\nวิทยา - ลากิจ"} />
        </div>
        <div className="maintenance-form">
          <strong>ซ่อมบำรุงเครื่องจักร</strong>
          <div className="form-grid">
            <Input name="maintenance_machine" label="เครื่องจักรคัน/รายการใด" />
            <Input name="maintenance_problem" label="เป็นอะไร / อาการ" />
            <Select name="maintenance_status" label="สถานะ" options={["", "ใช้งานได้", "รอซ่อม", "กำลังซ่อม", "ซ่อมเสร็จแล้ว", "ต้องเปลี่ยนเครื่องจักร"]} />
            <Input name="maintenance_site" label="เครื่องจักรอยู่ที่หน้างานใด" />
          </div>
        </div>
        <label className="file-button">
          + แนบภาพ
          <input type="file" multiple accept="image/*" onChange={(event) => setFiles((current) => [...current, ...Array.from(event.target.files || [])])} />
        </label>
        <p className="file-count">เลือกไฟล์แล้ว {files.length} รายการ</p>
        <button className="primary" type="submit">บันทึก Daily Report</button>
      </form>

      {project.daily_reports?.map((daily) => (
        <article className="daily-card" key={daily.id}>
          <div className="split">
            <div>
              <strong>{daily.report_date} · {daily.work}</strong>
              <p className="muted">ผู้บันทึก: {daily.reporter_name || "-"} · ปริมาณงาน: {daily.quantity || "-"}</p>
            </div>
            <span className="badge">{daily.photo_count || 0} รูป</span>
          </div>
          <div className="info-grid">
            <Info label="แรงงาน" value={`${daily.manpower || 0} คน`} />
            <Info label="น้ำมัน" value={`${daily.fuel_liters || 0} ลิตร`} />
            <Info label="ปัญหา" value={daily.issue || "-"} />
          </div>
          {daily.absences?.length > 0 && (
            <div className="absence">
              <strong>คนขาดงานและสาเหตุ</strong>
              {daily.absences.map((absence, index) => (
                <p key={absence.id || `${absence.person_name}-${index}`}>{absence.person_name} - {absence.reason || "-"}</p>
              ))}
            </div>
          )}
          {daily.maintenance_logs?.map((log) => (
            <div className="maintenance-form" key={log.id || log.machine}>
              <strong>ซ่อมบำรุง: {log.machine}</strong>
              <p>อาการ: {log.problem || "-"}</p>
              <p>สถานะ: {log.status || "-"}</p>
              <p>อยู่ที่หน้างาน: {log.site || "-"}</p>
            </div>
          ))}
        </article>
      ))}
    </section>
  );
}

function Docs({ project, files, setFiles, onSubmit }) {
  const docs = project.attachments || [];
  return (
    <section className="panel list">
      <form className="daily-form" onSubmit={onSubmit}>
        <h3>แนบเอกสารโครงการ</h3>
        <div className="form-grid">
          <Select name="category" label="ประเภทเอกสาร" options={["สัญญา / BOQ", "Job Mix Design", "ผลทดสอบ Density / Core / Lab", "รูปหน้างาน", "เอกสารส่งมอบ"]} />
          <Input name="manual_name" label="หรือกรอกชื่อเอกสาร" />
        </div>
        <label className="file-button">
          + แนบเอกสาร
          <input type="file" multiple onChange={(event) => setFiles((current) => [...current, ...Array.from(event.target.files || [])])} />
        </label>
        <p className="file-count">เลือกไฟล์แล้ว {files.length} รายการ</p>
        <button className="primary" type="submit">บันทึกเอกสารแนบ</button>
      </form>

      {docs.length ? docs.map((doc) => (
        <article className="doc-row" key={doc.id || doc.file_name}>
          {doc.file_url ? <a href={doc.file_url} target="_blank">{doc.file_name}</a> : <span>{doc.file_name}</span>}
          <strong>{doc.category}</strong>
        </article>
      )) : <div className="empty">ยังไม่มีเอกสารแนบ</div>}
    </section>
  );
}

function Maintenance({ items }) {
  const waiting = items.filter((item) => item.status === "รอซ่อม").length;
  const repairing = items.filter((item) => item.status === "กำลังซ่อม").length;

  return (
    <section className="panel list">
      <div className="info-grid">
        <Info label="รายการทั้งหมด" value={items.length} />
        <Info label="รอซ่อม" value={waiting} />
        <Info label="กำลังซ่อม" value={repairing} />
      </div>
      {items.length ? items.map((item, index) => (
        <article className="maintenance-form" key={`${item.machine}-${index}`}>
          <div className="split">
            <div>
              <strong>{item.machine}</strong>
              <p className="muted">{item.project_code} · {item.project_name}</p>
            </div>
            <span className="badge">{item.status || "ไม่ระบุสถานะ"}</span>
          </div>
          <p>เป็นอะไร: {item.problem || "-"}</p>
          <p>อยู่ที่หน้างาน: {item.site || "-"}</p>
          <p>วันที่รายงาน: {item.report_date || "-"}</p>
        </article>
      )) : <div className="empty">ยังไม่มีรายการซ่อมบำรุง</div>}
    </section>
  );
}
