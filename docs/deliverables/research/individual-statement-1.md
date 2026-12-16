# Individual Statement 1 — Trần Khánh Bình (CIT22)
**ICPC 200 | EIU | Deadline: Sunday 25/10/2026 23:59**
**Word count: ~490 words**

---

## 📋 Hướng dẫn nộp bài

1. Copy phần **ENGLISH TEXT** bên dưới vào Moodle Discussion Board
2. Đính kèm hoặc paste thêm ảnh `Module_1_HR_Case.png` làm artefact minh họa
3. Sau khi post, **comment vào bài của ít nhất 2 bạn khác** (yêu cầu formative task)

---

## ✅ ENGLISH TEXT (copy từ đây)

---

**Individual Statement 1: Bringing My Artefact**

**Artefact: UML State Machine Diagram — HR Case Management Workflow (iLD Coffee Internal Portal)**

---

For this individual statement, I have selected a UML State Machine Diagram representing the HR Case/Ticket Management workflow of the iLD Coffee Internal Employee Portal as my chosen artefact. This diagram maps the complete lifecycle of an HR enquiry—from initial submission by an employee through to resolution and formal closure—and defines the transitions, conditions, and actor responsibilities at each stage.

As the sole developer within an otherwise business-focused team, my primary contribution to this interdisciplinary project has been translating loosely defined organisational needs into a structured, technically verifiable architecture. The State Machine Diagram is the clearest expression of that contribution. Unlike a general flowchart, a state machine enforces explicit constraints: every state must be reachable, every transition must have a defined trigger, and every exception path must be handled. This discipline directly reflects how I approach problem-solving—through decomposition, boundary definition, and systematic coverage of edge cases.

My worldview as a software engineer is shaped by the principle that ambiguity is the root cause of most project failure. When our business members described the HR ticket process in everyday language ("HR will look at it and respond"), I recognised immediately that this description contained multiple unresolved states: *Who assigns the ticket? What happens if the employee provides insufficient information? What defines "resolved" versus "closed"?* By formalising these questions into the diagram's five states—*New, Assigned, Pending Clarification, Resolved, Closed*—I converted informal understanding into a shared contract that both the business and technical sides of the team could verify against. This is consistent with Pressman and Maxim's (2014) argument that modelling artefacts serve as "bridges between requirements and implementation," reducing the communication overhead between stakeholders with different professional backgrounds.

This artefact also shaped how I guided the team's subsequent design decisions. Because the state machine made role responsibilities explicit—distinguishing what an *Employee*, an *HR Case Handler*, and an *HR Manager* can each do at each state—it became the foundation for defining access-control logic, SLA tracking requirements, and the escalation path for sensitive complaints. According to Sommerville (2016), a well-defined behavioural model is prerequisite to any meaningful discussion of system architecture, and our project has borne this out: the diagram has been revised twice following mentor feedback, each revision reflecting a deeper understanding of iLD Coffee's actual operational structure.

Working in this interdisciplinary context has reinforced for me that technical rigour and business empathy are not opposing forces. A developer's value is not only in writing code but in imposing enough structure on a problem that the whole team—regardless of background—can reason about it clearly and build upon it confidently.

---

**References**

Pressman, R. S., & Maxim, B. R. (2014). *Software engineering: A practitioner's approach* (8th ed.). McGraw-Hill Education.

Sommerville, I. (2016). *Software engineering* (10th ed.). Pearson Education.

---

## 📝 Ghi chú cho anh Bình

- **Artefact đính kèm**: `Module_1_HR_Case.png` (sơ đồ workflow HR đã vẽ)
- Bài viết **~490 từ** — nằm trong giới hạn 500 từ tối đa
- Đã tích hợp: (1) định nghĩa artefact rõ ràng, (2) góc nhìn IT/Dev về tư duy hệ thống, (3) đóng góp liên ngành, (4) 2 references APA học thuật chuẩn
- Đề cập đến **mentor feedback** (thầy Cường đã phản biện) → thể hiện anh có theo dõi và cải thiện
- Nếu anh muốn thêm/bớt chi tiết cá nhân → báo tôi chỉnh ngay

