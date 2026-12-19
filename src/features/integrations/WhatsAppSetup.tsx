import { ExternalLink, MessageCircle, ShieldCheck } from 'lucide-react'
import './WhatsAppSetup.css'

type Language = 'ar' | 'en'

const setupGuides = {
  ar: {
    title: 'ربط واتساب للأعمال',
    description: 'دليل تجهيز الربط الرسمي لإشعارات الطلبات والتوصيل والمدفوعات.',
    status: 'غير متصل',
    statusHint: 'هذه الصفحة دليل إعداد فقط؛ الإرسال والاستقبال غير مفعلين بعد.',
    securityTitle: 'لا تضع رمز الوصول في هذه الصفحة أو في المحادثات',
    securityDescription: 'عند تنفيذ الربط، تحفظ بيانات Meta على الخادم في مخزن أسرار آمن، ولا تُرسل إلى المتصفح أو قاعدة بيانات المتجر.',
    stepsTitle: 'خطوات إعداد Meta',
    steps: [
      {
        title: 'أنشئ تطبيق Meta للأعمال',
        description: 'سجّل في Meta for Developers وأنشئ تطبيقًا باستخدام حالة استخدام WhatsApp، ثم اربطه بمحفظة أعمالك.',
      },
      {
        title: 'أضف حساب ورقم WhatsApp Business',
        description: 'اربط حساب WhatsApp Business ورقمًا مخصصًا ومتحققًا منه. احتفظ بمعرّف رقم الهاتف ومعرّف حساب WhatsApp Business.',
      },
      {
        title: 'أنشئ رمز وصول دائمًا',
        description: 'أنشئ System User في إعدادات الأعمال وامنحه أقل الصلاحيات المطلوبة، ثم أنشئ رمزًا دائمًا ولا تستخدم رمز الاختبار المؤقت.',
      },
      {
        title: 'اعتمد قوالب الرسائل',
        description: 'أنشئ واعتمد قوالب Utility لإشعارات الطلب والتوصيل والدفع؛ الرسائل الآلية خارج نافذة خدمة العميل تتطلب قوالب معتمدة.',
      },
      {
        title: 'جهّز Webhook آمنًا',
        description: 'يلزم عنوان HTTPS عام، ورمز تحقق للـWebhook، وسر التطبيق للتحقق من توقيع Meta واستقبال حالات الرسائل.',
      },
    ],
    requiredTitle: 'المعلومات المطلوبة عند تفعيل الربط',
    required: [
      'رمز وصول دائم من Meta',
      'معرّف رقم الهاتف وحساب WhatsApp Business',
      'سر التطبيق ورمز التحقق للـWebhook',
      'قوالب الرسائل المعتمدة ورقم واتساب الشركة للتنبيهات الإدارية',
    ],
    eventsTitle: 'الأحداث المراد إشعارها',
    events: [
      'وصول طلب جديد',
      'تغيّر حالة الشحن أو التسليم',
      'تسجيل دفعة أو استحقاق رصيد',
      'تنبيهات إدارية للمدير العام',
    ],
    consentTitle: 'موافقة المستلمين',
    consentDescription: 'قبل إرسال إشعارات إلى التاجر، يجب تسجيل موافقته على تلقي رسائل WhatsApp واحترام طلب إلغاء الاشتراك.',
    docs: 'دليل Meta الرسمي للبدء',
    webhookDocs: 'شرح Webhooks الرسمي',
    futureNote: 'بعد إعداد حساب Meta وتوفير القيم المطلوبة، يلزم تفعيل نقطة Webhook وربط أحداث المتجر وإجراء اختبار إرسال قبل تشغيل الإشعارات الفعلية.',
  },
  en: {
    title: 'WhatsApp Business connection',
    description: 'Prepare the official connection for order, delivery, and payment notifications.',
    status: 'Not connected',
    statusHint: 'This is setup guidance only; sending and receiving are not enabled yet.',
    securityTitle: 'Do not enter an access token here or share it in chat',
    securityDescription: 'When integration is implemented, Meta credentials must be stored server-side in a secret store and never exposed to the browser or store database.',
    stepsTitle: 'Meta setup steps',
    steps: [
      {
        title: 'Create a Meta business app',
        description: 'Register with Meta for Developers, create an app using the WhatsApp use case, and connect it to your business portfolio.',
      },
      {
        title: 'Add a WhatsApp Business account and number',
        description: 'Connect a WhatsApp Business account and a verified business number. Keep the phone number ID and WhatsApp Business account ID.',
      },
      {
        title: 'Create a permanent access token',
        description: 'Create a System User in Business Settings and grant only required permissions. Use a permanent token, not the temporary test token.',
      },
      {
        title: 'Get message templates approved',
        description: 'Create and approve Utility templates for order, delivery, and payment notices; automated messages outside the customer service window require approved templates.',
      },
      {
        title: 'Prepare a secure webhook',
        description: 'A public HTTPS callback, webhook verification token, and app secret are required to verify Meta signatures and receive message statuses.',
      },
    ],
    requiredTitle: 'Information needed when enabling integration',
    required: [
      'Permanent Meta access token',
      'Phone number ID and WhatsApp Business account ID',
      'App secret and webhook verification token',
      'Approved message templates and the company WhatsApp number for admin alerts',
    ],
    eventsTitle: 'Planned notification events',
    events: [
      'New order received',
      'Shipment or delivery status changes',
      'Payment recorded or balance due',
      'General-manager administrative alerts',
    ],
    consentTitle: 'Recipient consent',
    consentDescription: 'Before sending WhatsApp notices to a trader, record their consent and honor opt-out requests.',
    docs: 'Official Meta getting-started guide',
    webhookDocs: 'Official Webhooks guide',
    futureNote: 'After the Meta account is ready and the required values are available, the webhook endpoint and store events must be connected and a test message verified before enabling live notifications.',
  },
} as const

export default function WhatsAppSetup({ language }: { language: Language }) {
  const copy = setupGuides[language]

  return (
    <section className="whatsapp-setup">
      <header className="whatsapp-setup-hero glass-card">
        <span className="whatsapp-setup-icon"><MessageCircle size={21} /></span>
        <div>
          <h2>{copy.title}</h2>
          <p>{copy.description}</p>
        </div>
        <span className="whatsapp-setup-status"><i />{copy.status}</span>
      </header>

      <div className="whatsapp-setup-security glass-card">
        <ShieldCheck size={18} />
        <div><strong>{copy.securityTitle}</strong><p>{copy.securityDescription}</p></div>
      </div>

      <section className="whatsapp-setup-panel glass-card">
        <h3>{copy.stepsTitle}</h3>
        <ol className="whatsapp-setup-steps">
          {copy.steps.map((step, index) => (
            <li key={step.title}>
              <span>{index + 1}</span>
              <div><strong>{step.title}</strong><p>{step.description}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <div className="whatsapp-setup-grid">
        <section className="whatsapp-setup-panel glass-card">
          <h3>{copy.requiredTitle}</h3>
          <ul className="whatsapp-setup-list">
            {copy.required.map((item) => <li key={item}><i />{item}</li>)}
          </ul>
        </section>
        <section className="whatsapp-setup-panel glass-card">
          <h3>{copy.eventsTitle}</h3>
          <ul className="whatsapp-setup-list">
            {copy.events.map((item) => <li key={item}><i />{item}</li>)}
          </ul>
        </section>
      </div>

      <div className="whatsapp-setup-consent glass-card">
        <strong>{copy.consentTitle}</strong>
        <p>{copy.consentDescription}</p>
      </div>

      <div className="whatsapp-setup-footer">
        <div className="whatsapp-setup-links">
          <a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started.md/" target="_blank" rel="noreferrer">
            {copy.docs}<ExternalLink size={13} />
          </a>
          <a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint.md/" target="_blank" rel="noreferrer">
            {copy.webhookDocs}<ExternalLink size={13} />
          </a>
        </div>
        <p>{copy.futureNote}</p>
      </div>
    </section>
  )
}
