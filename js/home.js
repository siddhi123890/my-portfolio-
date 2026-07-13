/* ============================================================
   HOME JS — Typing effect, scroll spy, home-specific logic
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  initTypingEffect();
  initScrollSpy();
});


/* ─── Typing Effect ─── */
function initTypingEffect() {
  const element = document.getElementById('typed-role');
  if (!element) return;
  
  const roles = [
    'AI/ML Engineer',
    'Full-Stack Developer',
    'Problem Solver',
    'Open Source Contributor',
  ];
  
  let roleIndex = 0;
  let charIndex = 0;
  let isDeleting = false;
  let isPaused = false;
  
  const TYPING_SPEED = 80;
  const DELETING_SPEED = 45;
  const PAUSE_AFTER_TYPE = 2000;
  const PAUSE_AFTER_DELETE = 400;
  
  function tick() {
    const currentRole = roles[roleIndex];
    
    if (isPaused) {
      isPaused = false;
      if (isDeleting) {
        setTimeout(tick, PAUSE_AFTER_DELETE);
      } else {
        setTimeout(tick, PAUSE_AFTER_TYPE);
      }
      return;
    }
    
    if (!isDeleting) {
      // Typing
      charIndex++;
      element.textContent = currentRole.substring(0, charIndex);
      
      if (charIndex === currentRole.length) {
        isDeleting = true;
        isPaused = true;
        setTimeout(tick, PAUSE_AFTER_TYPE);
        return;
      }
      
      setTimeout(tick, TYPING_SPEED + Math.random() * 40);
    } else {
      // Deleting
      charIndex--;
      element.textContent = currentRole.substring(0, charIndex);
      
      if (charIndex === 0) {
        isDeleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        isPaused = true;
        setTimeout(tick, PAUSE_AFTER_DELETE);
        return;
      }
      
      setTimeout(tick, DELETING_SPEED);
    }
  }
  
  // Start after a short delay
  setTimeout(tick, 800);
}


/* ─── Scroll Spy (active nav link based on section in view) ─── */
function initScrollSpy() {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-link[href^="#"], .nav-link[href^="index.html#"]');
  
  if (!sections.length || !navLinks.length) return;
  
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        
        navLinks.forEach(link => {
          link.classList.remove('active');
          const href = link.getAttribute('href');
          if (href === `#${id}` || href === `index.html#${id}`) {
            link.classList.add('active');
          }
        });
      }
    });
  }, {
    threshold: 0.3,
    rootMargin: `-${getComputedStyle(document.documentElement).getPropertyValue('--nav-height').trim() || '72px'} 0px -40% 0px`,
  });
  
  sections.forEach(section => observer.observe(section));
}
