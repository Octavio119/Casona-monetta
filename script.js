'use strict';

/* ═══════════════════════════════════════════════════════
   EMAILJS — CONFIGURACIÓN
   ─────────────────────────────────────────────────────
   Para activar el envío real de correos a gmonettaservicios@gmail.com:

   1. Ve a https://www.emailjs.com y crea una cuenta gratuita.
   2. En "Email Services" → "Add New Service" → elige Gmail
      → conecta la cuenta gmonettaservicios@gmail.com → copia el Service ID.
   3. En "Email Templates" → "Create New Template":
      - To email:  gmonettaservicios@gmail.com
      - Subject:   Nueva consulta de {{from_name}} — Casona Monetta
      - Body:
          Nombre:     {{from_name}}
          Email:      {{from_email}}
          Teléfono:   {{phone}}
          Tipo:       {{tipo}}
          Evento:     {{tipo_evento}}
          Fecha:      {{fecha}}
          Mensaje:    {{message}}
      → Guarda y copia el Template ID.
   4. En "Account" → copia tu Public Key.
   5. Reemplaza los valores de abajo con tus credenciales.
═══════════════════════════════════════════════════════ */
const EMAIL_CFG = {
  publicKey:  'TU_PUBLIC_KEY',      // Account → General → Public Key
  serviceId:  'TU_SERVICE_ID',      // Email Services → Service ID
  templateId: 'TU_TEMPLATE_ID',     // Email Templates → Template ID
};

const EMAILJS_READY = EMAIL_CFG.publicKey !== 'TU_PUBLIC_KEY';

if (EMAILJS_READY) {
  emailjs.init({ publicKey: EMAIL_CFG.publicKey });
}

/* ─── HEADER scroll ───────────────────────────────── */
const header = document.getElementById('header');
window.addEventListener('scroll', () => {
  header.classList.toggle('up', window.scrollY > 55);
}, { passive: true });
header.classList.toggle('up', window.scrollY > 55);

/* ─── MENÚ MÓVIL ──────────────────────────────────── */
const burger = document.getElementById('navBurger');
const menu   = document.getElementById('navMenu');

burger.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  burger.setAttribute('aria-expanded', open);
  document.body.style.overflow = open ? 'hidden' : '';
});

menu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));

document.addEventListener('click', e => {
  if (!header.contains(e.target)) closeMenu();
});

function closeMenu() {
  menu.classList.remove('open');
  burger.setAttribute('aria-expanded', false);
  document.body.style.overflow = '';
}

/* ─── ANIMACIONES SCROLL ──────────────────────────── */
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const siblings = [...entry.target.parentElement.querySelectorAll('[data-animate]')];
    const idx   = siblings.indexOf(entry.target);
    const delay = siblings.length > 1 ? idx * 90 : 0;
    setTimeout(() => entry.target.classList.add('in'), delay);
    observer.unobserve(entry.target);
  });
}, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });

document.querySelectorAll('[data-animate]').forEach(el => observer.observe(el));

/* ─── CONTADORES ANIMADOS ─────────────────────────── */
const countObs = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el  = entry.target;
    const end = parseInt(el.dataset.count, 10);
    if (isNaN(end)) return;

    const dur   = 1800;
    const start = performance.now();

    (function tick(now) {
      const p = Math.min((now - start) / dur, 1);
      const v = Math.round((1 - Math.pow(1 - p, 3)) * end);
      el.textContent = (end >= 1000 ? v.toLocaleString('es-CL') : v) + (end >= 100 ? '+' : '');
      if (p < 1) requestAnimationFrame(tick);
    })(start);

    countObs.unobserve(el);
  });
}, { threshold: 0.6 });

document.querySelectorAll('[data-count]').forEach(el => countObs.observe(el));

/* ─── GALERÍA LIGHTBOX ────────────────────────────── */
const lightbox = document.getElementById('lightbox');
const lbImg    = document.getElementById('lbImg');
const lbClose  = document.getElementById('lbClose');

document.querySelectorAll('.gal__item').forEach(item => {
  item.addEventListener('click', () => {
    const img = item.querySelector('img');
    if (!img) return;
    lbImg.src = img.src;
    lbImg.alt = img.alt;
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    lbClose.focus();
  });
});

lbClose.addEventListener('click', closeLb);
lightbox.addEventListener('click', e => { if (e.target === lightbox) closeLb(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); });

function closeLb() {
  lightbox.classList.remove('open');
  lbImg.src = '';
  document.body.style.overflow = '';
}

/* ─── FORM TABS ───────────────────────────────────── */
const tipoInputs  = document.querySelectorAll('input[name="tipo"]');
const eventoField = document.getElementById('eventoField');

tipoInputs.forEach(radio => {
  radio.addEventListener('change', () => {
    if (eventoField) eventoField.style.display = radio.value === 'evento' ? 'flex' : 'none';
  });
});

if (eventoField) eventoField.style.display = 'none';

/* ─── FORMULARIO — envío por EmailJS ─────────────── */
const form       = document.getElementById('contactForm');
const formOk     = document.getElementById('formOk');
const formOkName = document.getElementById('formOkName');
const formOkMsg  = document.getElementById('formOkMsg');

if (form) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    let valid = true;

    // Validación campos required
    form.querySelectorAll('[required]').forEach(f => {
      f.classList.remove('err');
      if (!f.value.trim()) { f.classList.add('err'); valid = false; }
    });

    // Validar radio tipo
    if (!form.querySelector('input[name="tipo"]:checked')) valid = false;

    // Validar formato email
    const emailEl = form.querySelector('#email');
    if (emailEl?.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value)) {
      emailEl.classList.add('err');
      valid = false;
    }

    if (!valid) {
      form.querySelector('.err')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // Capturar nombre ANTES de resetear el form
    const userName    = form.querySelector('#nombre')?.value.trim() || '';
    const firstName   = userName.split(' ')[0];

    // Estado de carga
    const btn     = form.querySelector('[type="submit"]');
    const btnSpan = btn.querySelector('span');
    btn.disabled  = true;
    btnSpan.textContent = 'Enviando...';

    // Datos del formulario para EmailJS
    const tipoEvento = form.querySelector('#tipoEvento')?.value || '—';
    const tipoConsulta = form.querySelector('input[name="tipo"]:checked')?.value || '—';

    const templateParams = {
      from_name:   userName,
      from_email:  form.querySelector('#email')?.value || '',
      phone:       form.querySelector('#telefono')?.value || '—',
      tipo:        tipoConsulta,
      tipo_evento: tipoEvento,
      fecha:       form.querySelector('#fecha')?.value || '—',
      message:     form.querySelector('#mensaje')?.value || '',
      to_email:    'gmonettaservicios@gmail.com',
    };

    try {
      if (EMAILJS_READY) {
        // Envío real por EmailJS
        await emailjs.send(EMAIL_CFG.serviceId, EMAIL_CFG.templateId, templateParams);
      } else {
        // Demo: simular delay (eliminar cuando EmailJS esté configurado)
        await new Promise(r => setTimeout(r, 1000));
        console.info('⚠️  EmailJS no configurado — revisa las instrucciones en script.js');
      }

      // Éxito
      form.reset();
      if (eventoField) eventoField.style.display = 'none';
      btn.disabled    = false;
      btnSpan.textContent = 'Enviar consulta';

      // Mensaje personalizado con el nombre del usuario
      if (formOkName) formOkName.textContent = `¡Gracias, ${firstName}!`;
      if (formOkMsg)  formOkMsg.textContent  =
        `Tu consulta ha sido enviada exitosamente a nuestro equipo. Te contactaremos en menos de 24 horas hábiles.`;

      formOk.hidden = false;
      formOk.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setTimeout(() => { formOk.hidden = true; }, 8000);

    } catch (err) {
      // Error de envío
      console.error('Error al enviar:', err);
      btn.disabled    = false;
      btnSpan.textContent = 'Enviar consulta';

      if (formOkName) formOkName.textContent = 'Error al enviar';
      if (formOkMsg)  formOkMsg.textContent  =
        'Hubo un problema al enviar tu mensaje. Por favor escríbenos directamente a gmonettaservicios@gmail.com';

      formOk.classList.add('form__ok--error');
      formOk.hidden = false;
      setTimeout(() => {
        formOk.hidden = true;
        formOk.classList.remove('form__ok--error');
      }, 8000);
    }
  });

  form.querySelectorAll('input, select, textarea').forEach(f => {
    f.addEventListener('input', () => f.classList.remove('err'));
  });
}

/* ─── SCROLL SPY ──────────────────────────────────── */
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav__menu a[href^="#"]');

sections.forEach(s => {
  new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
      navLinks.forEach(a => a.classList.remove('active'));
      document.querySelector(`.nav__menu a[href="#${s.id}"]`)?.classList.add('active');
    }
  }, { rootMargin: '-40% 0px -40% 0px' }).observe(s);
});
