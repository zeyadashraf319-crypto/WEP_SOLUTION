(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const config = window.WEP_CONFIG || {};
  let currentLang = "ar";
  let supabaseClient = null;

  if (window.supabase?.createClient &&
      config.SUPABASE_URL?.startsWith("https://") &&
      config.SUPABASE_ANON_KEY &&
      !config.SUPABASE_ANON_KEY.includes("YOUR_")) {
    supabaseClient = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
  }

  $("#year").textContent = new Date().getFullYear();
  $("#contactEmail").textContent = config.CONTACT_EMAIL || "hello@wepsolution.com";

  // Mobile navigation
  $("#mobileMenu").addEventListener("click", () => $("#mainNav").classList.toggle("open"));
  $$("#mainNav a").forEach(a => a.addEventListener("click", () => $("#mainNav").classList.remove("open")));

  // Language switch
  $("#languageSwitch").addEventListener("click", () => {
    currentLang = currentLang === "ar" ? "en" : "ar";
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === "ar" ? "rtl" : "ltr";
    document.body.dir = currentLang === "ar" ? "rtl" : "ltr";
    $("#languageSwitch").textContent = currentLang === "ar" ? "EN" : "ع";
    $$("[data-ar][data-en]").forEach(el => {
      const value = el.dataset[currentLang];
      if (value !== undefined) el.innerHTML = value;
    });
    const nameInput = $('input[name="name"]');
    if (nameInput) nameInput.placeholder = currentLang === "ar" ? " " : "Your name";
    const status = $("#formStatus");
    status.textContent = "";
  });

  // Scroll progress and reveal animations
  const progress = $("#scrollProgress");
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? window.scrollY / max * 100 : 0) + "%";
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    $$(".reveal").forEach(el => observer.observe(el));
  } else {
    $$(".reveal").forEach(el => el.classList.add("visible"));
  }

  // Pricing CTA preselects requested package
  $$(".price-button").forEach(button => button.addEventListener("click", () => {
    const field = $("#serviceSelect");
    if (field) field.value = "موقع إلكتروني / باقة " + button.dataset.plan;
  }));

  // Contact form: save to Supabase when configured; otherwise open WhatsApp or show setup guidance.
  $("#contactForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $("#formStatus");
    const submit = $(".submit-button", form);
    const data = Object.fromEntries(new FormData(form).entries());
    data.name = String(data.name || "").trim();
    data.phone = String(data.phone || "").trim();
    data.message = String(data.message || "").trim();

    if (data.name.length < 2 || data.phone.length < 7) {
      status.textContent = currentLang === "ar" ? "من فضلك اكتب الاسم ورقم هاتف صحيح." : "Please enter your name and a valid phone number.";
      return;
    }
    if (data.message.length > 1500) {
      status.textContent = currentLang === "ar" ? "الرسالة طويلة جدًا." : "Your message is too long.";
      return;
    }

    submit.disabled = true;
    submit.style.opacity = ".65";
    status.textContent = currentLang === "ar" ? "جارٍ إرسال طلبك..." : "Sending your inquiry...";

    try {
      if (supabaseClient) {
        const { error } = await supabaseClient.from("leads").insert([{
          name: data.name,
          phone: data.phone,
          business_type: data.business_type,
          service: data.service,
          message: data.message || null,
          source: "website"
        }]);
        if (error) throw error;
        status.textContent = currentLang === "ar" ? "تم استلام طلبك بنجاح. هنتواصل معاك قريبًا." : "Your inquiry was received. We'll be in touch soon.";
        form.reset();
      } else if (config.WHATSAPP_NUMBER) {
        const msg = [
          "طلب تواصل جديد من موقع WEP SOLUTION",
          "الاسم: " + data.name,
          "الهاتف: " + data.phone,
          "النشاط: " + data.business_type,
          "الخدمة: " + data.service,
          "التفاصيل: " + (data.message || "لا يوجد")
        ].join("\n");
        const url = "https://wa.me/" + config.WHATSAPP_NUMBER.replace(/\D/g, "") + "?text=" + encodeURIComponent(msg);
        window.open(url, "_blank", "noopener,noreferrer");
        status.textContent = currentLang === "ar" ? "فتحنا واتساب برسالة جاهزة. راجعها واضغط إرسال." : "WhatsApp opened with a prepared message. Review and send it.";
      } else {
        status.textContent = currentLang === "ar"
          ? "النموذج جاهز، لكن يلزم ربط قاعدة البيانات أو إضافة رقم واتساب في config.js قبل استقبال الطلبات."
          : "The form is ready, but connect Supabase or add a WhatsApp number in config.js to receive inquiries.";
      }
    } catch (error) {
      console.error("Contact form error:", error);
      status.textContent = currentLang === "ar"
        ? "حصلت مشكلة أثناء الإرسال. راجع إعدادات قاعدة البيانات أو حاول لاحقًا."
        : "Something went wrong. Check the database settings or try again later.";
    } finally {
      submit.disabled = false;
      submit.style.opacity = "1";
    }
  });
})();