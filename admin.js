(() => {
  const $ = s => document.querySelector(s);
  const cfg = window.WEP_CONFIG || {};
  const configured = window.supabase?.createClient &&
    cfg.SUPABASE_URL?.startsWith("https://") &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const client = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const loginPanel = $("#loginPanel"), dashboard = $("#dashboard");
  let allLeads = [];

  if (!client) $("#loginStatus").textContent = "أضف بيانات Supabase في config.js أولًا.";

  async function isAdmin(userId) {
    const { data, error } = await client.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return !!data;
  }

  async function showDashboard(user) {
    const allowed = await isAdmin(user.id);
    if (!allowed) {
      await client.auth.signOut();
      $("#loginStatus").textContent = "هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.";
      return;
    }
    loginPanel.hidden = true;
    dashboard.hidden = false;
    $("#logoutBtn").hidden = false;
    $("#adminUser").textContent = user.email || "Admin";
    await loadLeads();
  }

  $("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!client) return;
    const fd = new FormData(e.currentTarget);
    $("#loginStatus").textContent = "جارٍ التحقق...";
    const { data, error } = await client.auth.signInWithPassword({
      email: fd.get("email"), password: fd.get("password")
    });
    if (error) { $("#loginStatus").textContent = "تعذر تسجيل الدخول. راجع البريد وكلمة المرور."; return; }
    try { await showDashboard(data.user); }
    catch (err) { console.error(err); $("#loginStatus").textContent = "تعذر التحقق من صلاحيات الحساب."; }
  });

  $("#logoutBtn").addEventListener("click", async () => {
    await client?.auth.signOut();
    location.reload();
  });
  $("#refreshBtn").addEventListener("click", loadLeads);
  $("#searchInput").addEventListener("input", renderLeads);

  async function loadLeads() {
    $("#dashboardStatus").textContent = "جارٍ تحميل الطلبات...";
    const { data, error } = await client.from("leads").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) {
      console.error(error);
      $("#dashboardStatus").textContent = "فشل تحميل البيانات. راجع سياسات RLS وصلاحيات الأدمن.";
      return;
    }
    allLeads = data || [];
    $("#totalCount").textContent = allLeads.length;
    $("#newCount").textContent = allLeads.filter(x => x.status === "new").length;
    $("#contactedCount").textContent = allLeads.filter(x => x.status === "contacted").length;
    $("#dashboardStatus").textContent = "";
    renderLeads();
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
  }

  function renderLeads() {
    const term = ($("#searchInput").value || "").trim().toLowerCase();
    const rows = allLeads.filter(x => [x.name,x.phone,x.business_type,x.service].join(" ").toLowerCase().includes(term));
    if (!rows.length) {
      $("#leadsBody").innerHTML = '<tr><td colspan="7" class="empty">لا توجد طلبات مطابقة حتى الآن.</td></tr>';
      return;
    }
    $("#leadsBody").innerHTML = rows.map(x => {
      const date = x.created_at ? new Date(x.created_at).toLocaleString("ar-EG", { dateStyle:"medium", timeStyle:"short" }) : "—";
      return `<tr>
        <td>${esc(x.name)}</td><td>${esc(x.phone)}</td><td>${esc(x.business_type)}</td><td>${esc(x.service)}</td><td>${esc(date)}</td>
        <td><select data-status="${esc(x.id)}"><option value="new" ${x.status==="new"?"selected":""}>جديد</option><option value="contacted" ${x.status==="contacted"?"selected":""}>تم التواصل</option><option value="closed" ${x.status==="closed"?"selected":""}>مغلق</option></select></td>
        <td><button data-view="${esc(x.id)}">التفاصيل</button></td>
      </tr>`;
    }).join("");
    $$("[data-status]").forEach(sel => sel.addEventListener("change", async () => {
      const { error } = await client.from("leads").update({ status: sel.value }).eq("id", sel.dataset.status);
      if (error) { $("#dashboardStatus").textContent = "تعذر تحديث الحالة."; return; }
      await loadLeads();
    }));
    $$("[data-view]").forEach(btn => btn.addEventListener("click", () => {
      const lead = allLeads.find(x => String(x.id) === btn.dataset.view);
      if (!lead) return;
      alert(`الاسم: ${lead.name}\nالهاتف: ${lead.phone}\nالنشاط: ${lead.business_type}\nالخدمة: ${lead.service}\nالرسالة: ${lead.message || "لا يوجد"}`);
    }));
  }
  const $$ = s => [...document.querySelectorAll(s)];

  async function init() {
    if (!client) return;
    const { data } = await client.auth.getSession();
    if (data.session?.user) {
      try { await showDashboard(data.session.user); }
      catch (err) { console.error(err); }
    }
  }
  init();
})();