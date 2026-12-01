const { KavenegarApi } = require("kavenegar");
const { sms: smsConfig, ownerPhone } = require("../config");

/**
 * لایه‌ی Adapter سرویس پیامک.
 *
 * بقیه‌ی پروژه فقط با توابع سطح بالا (sendOtpSms / sendOrderConfirmationSms /
 * sendOrderStatusSms / ...) کار می‌کنه، نه با جزئیات Provider - پس عوض کردن
 * Provider نباید هیچ کنترلر/روتی رو تغییر بده.
 *
 * Provider فعلی: کاوه‌نگار از طریق SMS_API_KEY.
 * برای اتصال پنل پیامکی جدید، باید API و مستندات همان پنل مشخص شود.
 * تا وقتی SMS_API_KEY خالی باشد، پیامک‌ها در حالت شبیه‌سازی لاگ می‌شوند.
 */

/* ----------------------------- کاوه‌نگار ----------------------------- */

const KAVENEGAR_TIMEOUT_MS = 10 * 1000;

let kavenegarClient = null;
function getKavenegar() {
  if (!kavenegarClient) kavenegarClient = KavenegarApi({ apikey: smsConfig.apiKey });
  return kavenegarClient;
}

/**
 * SDK کاوه‌نگار callback-محوره: callback(entries, status, message).
 * این wrapper اون رو به Promise تبدیل می‌کنه و سه مشکل SDK رو پوشش میده:
 *  - SDK تایم‌اوت نداره (اگه شبکه گیر کنه، درخواست کاربر تا ابد معلق می‌مونه)
 *  - روی خطای شبکه callback رو فقط با «یک» آرگومان (رشته‌ی JSON) صدا می‌زنه و status نداره
 *  - ممکنه callback رو دو بار صدا بزنه (یه بار موفق، یه بار از catch داخلی)
 */
function callKavenegar(method, params) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(value);
    };
    const timer = setTimeout(
      () => finish(reject, new Error("خطای کاوه‌نگار: پاسخی از سرور دریافت نشد (timeout)")),
      KAVENEGAR_TIMEOUT_MS
    );

    try {
      getKavenegar()[method](params, (entries, status, message) => {
        if (status === 200) return finish(resolve, entries);

        // خطای شبکه: فقط آرگومان اول پر میشه و یه رشته‌ی JSON مثل {"error":"..."} هست
        let reason = message;
        if (status === undefined && typeof entries === "string") {
          try {
            reason = JSON.parse(entries).error;
          } catch {
            reason = entries;
          }
        }
        const err = new Error(`خطای کاوه‌نگار: ${reason || "نامشخص"}${status ? ` (کد ${status})` : ""}`);
        err.status = status;
        finish(reject, err);
      });
    } catch (e) {
      finish(reject, e);
    }
  });
}

// Send برای هر گیرنده یه آرایه و VerifyLookup یه آبجکت تکی برمی‌گردونه
function firstEntry(entries) {
  return Array.isArray(entries) ? entries[0] : entries;
}

async function sendViaKavenegar(phone, message) {
  const params = { receptor: phone, message };
  // اگه sender خالی باشه نباید فرستاده بشه (کاوه‌نگار از خط پیش‌فرض حساب استفاده می‌کنه)
  if (smsConfig.sender) params.sender = smsConfig.sender;
  const entries = await callKavenegar("Send", params);
  return { ok: true, provider: "kavenegar", messageId: firstEntry(entries)?.messageid };
}

// ارسال کد تایید از طریق پترن تاییدشده کاوه‌نگار (VerifyLookup) - توصیه‌شده برای OTP
async function sendOtpViaKavenegarLookup(phone, code) {
  const entries = await callKavenegar("VerifyLookup", {
    receptor: phone,
    token: String(code), // توکن نباید فاصله داشته باشه؛ کد ما فقط رقمه
    template: smsConfig.otpTemplate,
  });
  return { ok: true, provider: "kavenegar-lookup", messageId: firstEntry(entries)?.messageid };
}

/* ------------------------------ توابع پایه ------------------------------ */

/**
 * تابع پایه - فقط همینجا Provider انتخاب میشه. اگه هیچ Providerی تنظیم نشده
 * باشه (حالت توسعه)، فقط لاگ می‌کنه و خطا نمی‌ده.
 * خطای Provider عمداً پرتاب میشه؛ فراخوان‌ها (auth/orders/payment) خودشون
 * catch و لاگ می‌کنن تا مثلاً ثبت سفارش به‌خاطر پیامک خراب نشه.
 */
async function sendSms(phone, message) {
  if (smsConfig.apiKey) {
    return sendViaKavenegar(phone, message);
  }
  console.log(`[SMS شبیه‌سازی‌شده - هیچ Provider ای در .env تنظیم نشده] به ${phone}:\n${message}`);
  return { ok: true, simulated: true };
}

async function sendOtpSms(phone, code) {
  // اگه پترن OTP کاوه‌نگار تنظیم شده باشه، از همون مسیر مخصوص (سریع‌تر و
  // قابل‌اعتمادتر، حتی برای شماره‌های بلک‌لیست تبلیغاتی) استفاده می‌کنیم.
  if (smsConfig.apiKey && smsConfig.otpTemplate) {
    return sendOtpViaKavenegarLookup(phone, code);
  }
  return sendSms(phone, `کد ورود روما واچ: ${code}\nاین کد رو در اختیار کسی قرار ندید.`);
}

async function sendOrderConfirmationSms(phone, order) {
  const amount = Number(order.total || 0).toLocaleString("fa-IR");
  return sendSms(
    phone,
    `روما واچ: سفارش شما با کد ${order.code} به مبلغ ${amount} تومان ثبت شد. پیگیری: romawatch.ir/tracking`
  );
}

// اطلاع‌رسانی به صاحب فروشگاه به‌محض ثبت هر سفارش جدید
async function sendNewOrderOwnerAlert(order) {
  if (!ownerPhone) return { ok: false, skipped: true };
  const amount = Number(order.total || 0).toLocaleString("fa-IR");
  const itemsCount = order.items.reduce((n, i) => n + i.qty, 0);
  return sendSms(
    ownerPhone,
    `سفارش جدید! کد: ${order.code}\nمبلغ: ${amount} تومان (${itemsCount} کالا)\nمشتری: ${order.customer.fullName} - ${order.customer.phone}`
  );
}

async function sendOrderStatusSms(phone, order) {
  const STATUS_FA = {
    paid: "پرداخت شد",
    processing: "در حال پردازش",
    shipped: "ارسال شد",
    delivered: "تحویل داده شد",
    cancelled: "لغو شد",
    payment_failed: "پرداخت ناموفق بود",
  };
  const label = STATUS_FA[order.status] || order.status;
  return sendSms(phone, `روما واچ: وضعیت سفارش ${order.code} تغییر کرد: ${label}`);
}

// وقتی مشتری خودش سفارش رو لغو می‌کنه، صاحب فروشگاه باید فوراً خبردار بشه
// (مخصوصاً اگه داشته آماده‌ی ارسالش می‌کرده)
async function sendOrderCancelledOwnerAlert(order) {
  if (!ownerPhone) return { ok: false, skipped: true };
  const amount = Number(order.total || 0).toLocaleString("fa-IR");
  return sendSms(
    ownerPhone,
    `لغو سفارش توسط مشتری!\nکد: ${order.code}\nمبلغ: ${amount} تومان\nمشتری: ${order.customer.fullName} - ${order.customer.phone}`
  );
}

module.exports = {
  sendSms,
  sendOtpSms,
  sendOrderConfirmationSms,
  sendOrderStatusSms,
  sendNewOrderOwnerAlert,
  sendOrderCancelledOwnerAlert,
};
