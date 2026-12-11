
// AI Social Media Management

function showPage(id, btn) {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });

  document.getElementById(id).classList.add('active');

  document.querySelectorAll('nav button').forEach(button => {
    button.classList.remove('active');
  });

  btn.classList.add('active');
}

function generateContent() {
  const topic = document.getElementById('topic').value;
  const kind = document.getElementById('kind').value;

  document.getElementById('output').value =
    kind + " - " + topic +
    "\n\nআপনার " + topic +
    " সমস্যার জন্য আমাদের সঙ্গে যোগাযোগ করুন।" +
    "\n\n#HomeService #Repair #" +
    topic.replaceAll(' ', '');
}

function copyContent() {
  const output = document.getElementById('output');

  navigator.clipboard.writeText(output.value)
    .then(() => alert('কনটেন্ট কপি হয়েছে'))
    .catch(() => alert('কপি করা যায়নি'));
}

function makeSEO() {
  const topic = document.getElementById('seoTopic').value.trim();

  if (!topic) {
    alert('বিষয় লিখুন');
    return;
  }

  document.getElementById('seoResult').value =
    "SEO Title: " + topic + " | Service & Repair\n\n" +
    "Description: " + topic +
    " সম্পর্কে বিস্তারিত পরিষেবা জানুন।\n\n" +
    "Tags: " + topic +
    ", home appliance repair, appliance service";
}

function replyComment() {
  const comment = document.getElementById('comment').value.trim();

  if (!comment) {
    alert('কমেন্ট লিখুন');
    return;
  }

  document.getElementById('reply').value =
    "ধন্যবাদ আপনার মন্তব্যের জন্য। " +
    "আপনার সমস্যাটি বিস্তারিত জানালে আমরা সাহায্য করতে পারব।";
}

let running = false;

function toggleAutomation() {
  running = !running;

  document.getElementById('autoStatus').textContent =
    running ? 'Demo Enabled' : 'Paused';
}
