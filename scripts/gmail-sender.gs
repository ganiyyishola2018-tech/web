// IDENTRA email sender. Paste all of this into a new project at script.google.com.
// 1. Run "setup" once and allow it to send email. It shows the key for GMAIL_SCRIPT_KEY.
// 2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
//    The address it gives, ending in /exec, is GMAIL_SCRIPT_URL.
// Only the app has the key, so nobody else can send with it.
function setup() {
  var store = PropertiesService.getScriptProperties();
  if (!store.getProperty('KEY')) store.setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  Logger.log('GMAIL_SCRIPT_KEY is: ' + store.getProperty('KEY'));
  Logger.log('Emails left today: ' + MailApp.getRemainingDailyQuota());
}
function doGet() { return ContentService.createTextOutput('The IDENTRA email sender is on.'); }
function doPost(e) {
  try { return reply(send(JSON.parse(e.postData.contents))); } catch (err) { return reply('failed'); }
}
function send(m) {
  var key = PropertiesService.getScriptProperties().getProperty('KEY');
  if (!key || m.key !== key) return 'wrong_key';
  if (!/^[^\s,;<>"]+@[^\s,;<>"]+$/.test(m.to)) return 'bad_address';
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return 'busy';
  try {
    var sent = CacheService.getScriptCache(), id = 'sent-' + m.id;
    if (sent.get(id)) return 'sent'; // the app asked twice because it missed the first answer
    if (MailApp.getRemainingDailyQuota() < 1) return 'daily_limit';
    MailApp.sendEmail({ to: m.to, subject: m.subject, body: m.text, htmlBody: m.html, name: 'IDENTRA' });
    sent.put(id, '1', 21600);
    return 'sent';
  } finally { lock.releaseLock(); }
}
function reply(result) { return ContentService.createTextOutput(JSON.stringify({ result: result })).setMimeType(ContentService.MimeType.JSON); }
