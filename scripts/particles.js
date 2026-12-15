let canvas, ctx, particles = [];
let mouseX = 0, mouseY = 0;

export function initParticles() {
  canvas = document.getElementById('particleCanvas');
  ctx = canvas.getContext('2d');
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  animate();
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (Math.random() < 0.2) addParticleTrail(e.clientX, e.clientY);
  });
  window.addParticleTrail = addParticleTrail;
  window.addParticleBurst = addParticleBurst;
}

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function addParticle(x, y, colorType = 'default') {
  let color;
  if (colorType === 'delete') color = `rgba(255, 80, 80, ${Math.random() * 0.7 + 0.3})`;
  else if (colorType === 'add') color = `rgba(80, 255, 80, ${Math.random() * 0.7 + 0.3})`;
  else color = `rgba(255, 200, 150, ${Math.random() * 0.7 + 0.3})`;
  particles.push({
    x, y,
    vx: (Math.random() - 0.5) * 2,
    vy: (Math.random() - 0.5) * 2 - 1,
    life: 1,
    size: Math.random() * 3 + 2,
    color: color
  });
}

function addParticleTrail(x, y) {
  if (Math.random() < 0.3) addParticle(x, y);
}

function addParticleBurst(x, y, count, colorType) {
  for (let i = 0; i < count; i++) addParticle(x, y, colorType);
}

function animate() {
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.02;
    p.vy += 0.1;
    if (p.life <= 0 || p.y > canvas.height + 50) {
      particles.splice(i,1);
      i--;
      continue;
    }
    ctx.globalAlpha = p.life * 0.7;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
  }
  requestAnimationFrame(animate);
}