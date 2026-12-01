document.addEventListener("DOMContentLoaded", async () => {
  const phoneStep = document.getElementById("phoneStep");
  const codeStep = document.getElementById("codeStep");
  const nameStep = document.getElementById("nameStep");
  const phoneInput = document.getElementById("phone-number");
  const codeInput = document.getElementById("otp-code");
  const nameInput = document.getElementById("user-name");
  const phoneDisplay = document.getElementById("phoneDisplay");
  const errorBox = document.getElementById("loginError");
  const sendBtn = document.getElementById("sendCodeBtn");
  const verifyBtn = document.getElementById("verifyBtn");
  const backBtn = document.getElementById("backBtn");

  const params = new URLSearchParams(location.search);
  const returnTo = params.get("returnTo") && params.get("returnTo").startsWith("./") ? params.get("returnTo") : "./index.html";
  let redirectAfterLogin = returnTo;

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
  }
  function setLoading(btn, loading, label) {
    btn.disabled = loading;
    btn.textContent = loading ? "در حال ارسال..." : label;
  }

  if (RomaAPI.isLoggedIn()) {
    try {
      const { user } = await RomaAPI.auth.me();
      location.replace(user.role === "admin" ? "./admin.html" : returnTo);
      return;
    } catch (err) {
      RomaAPI.clearToken();
      showError("نشست قبلی معتبر نیست. دوباره وارد حساب کاربری بشید.");
    }
  }

  let currentPhone = "";

  phoneStep.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError();
    const phone = phoneInput.value.trim();
    if (!/^09\d{9}$/.test(phone)) {
      showError("شماره تلفن معتبر نیست. مثال: 09123456789");
      return;
    }
    setLoading(sendBtn, true, "دریافت کد");
    try {
      await RomaAPI.auth.sendOtp(phone);
      currentPhone = phone;
      phoneDisplay.textContent = phone;
      phoneStep.hidden = true;
      codeStep.hidden = false;
      codeInput.value = "";
      codeInput.focus();
    } catch (err) {
      showError(err.message || "ارسال کد با خطا مواجه شد.");
    } finally {
      setLoading(sendBtn, false, "دریافت کد");
    }
  });

  codeStep.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError();
    const code = codeInput.value.trim();
    if (!code) {
      showError("کد تایید را وارد کنید.");
      return;
    }
    setLoading(verifyBtn, true, "ورود");
    try {
      const res = await RomaAPI.auth.verifyOtp(currentPhone, code);
      if (!res?.token || !res.user) throw new Error("پاسخ ورود از سرور معتبر نیست.");
      RomaAPI.setToken(res.token);
      redirectAfterLogin = res.user.role === "admin" ? "./admin.html" : returnTo;
      const savedName = String(res.user.name || "").trim();
      if (savedName) {
        try { localStorage.setItem("roma_user_name", savedName); } catch (e) {}
        window.RomaUI?.queueNotification("با موفقیت وارد حساب کاربری شدید.");
        location.replace(redirectAfterLogin);
      } else {
        try { localStorage.removeItem("roma_user_name"); } catch (e) {}
        codeStep.hidden = true;
        nameStep.hidden = false;
        nameInput.focus();
      }
    } catch (err) {
      showError(err.message || "کد وارد شده نامعتبر است.");
    } finally {
      setLoading(verifyBtn, false, "ورود");
    }
  });

  nameStep.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError();
    const name = nameInput.value.trim();
    if (!name) {
      showError("لطفاً نام خود را وارد کنید.");
      return;
    }
    try {
      const result = await RomaAPI.users.updateProfile({ name });
      if (!result?.user?.name) throw new Error("نام در پروفایل ذخیره نشد.");
      try { localStorage.setItem("roma_user_name", result.user.name); } catch (e) {}
      window.RomaUI?.queueNotification("با موفقیت وارد حساب کاربری شدید.");
      location.replace(redirectAfterLogin);
    } catch (err) {
      showError(err.message || "ذخیره نام در پروفایل با خطا مواجه شد.");
    }
  });

  backBtn.addEventListener("click", () => {
    hideError();
    codeStep.hidden = true;
    phoneStep.hidden = false;
  });
});
