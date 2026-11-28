const registration = document.getElementById('student-registration');
const registrationFields = [
  ['studentName', 'Student name'],
  ['batch', 'Batch'],
  ['town', 'Home town'],
  ['phone', 'Phone number'],
  ['whatsapp', 'WhatsApp number'],
  ['email', 'Email'],
  ['candidate', 'Candidate type']
];

registration.addEventListener('input', event => event.target.setCustomValidity(''));
registration.addEventListener('submit', event => {
  event.preventDefault();
  const message = ['*Accounting With Zimar*', '*New Student Registration*', ''];

  for (const [name, label] of registrationFields) {
    const input = registration.elements.namedItem(name);
    const value = input.value.trim();
    const invalidNumber = input.type === 'tel' &&
      (!/^\+?[0-9 ()-]+$/.test(value) || !/^\d{7,15}$/.test(value.replace(/\D/g, '')));
    if (!value || invalidNumber) {
      input.setCustomValidity(invalidNumber ? 'Enter a valid phone number.' : 'Please fill in this field.');
      input.reportValidity();
      return;
    }
    message.push(label + ': ' + value);
  }

  window.open('https://wa.me/94767273183' + '?text=' + encodeURIComponent(message.join('\n')), '_blank', 'noopener,noreferrer');
});
registration.querySelector('[type="submit"]').disabled = false;
