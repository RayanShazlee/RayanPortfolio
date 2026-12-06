const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#main-navigation");

if (menuToggle && navigation) {
  const closeMenu = () => {
    menuToggle.setAttribute("aria-expanded", "false");
    navigation.classList.remove("is-open");
  };

  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    navigation.classList.toggle("is-open", !isOpen);
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
      menuToggle.focus();
    }
  });
}

const canvas = document.querySelector("#neural-network");
const networkStatus = document.querySelector("#network-status");
const networkRouting = document.querySelector("#network-routing");

if (canvas) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The project observatory requires a 2D canvas context.");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const controls = [...document.querySelectorAll(".project-orbit")];
  const projects = controls.map((control, index) => ({
    control,
    name: control.querySelector("strong").textContent.trim(),
    href: control.getAttribute("href"),
    accent: ["#67d9ff", "#c4a4ff", "#76e6b1", "#ffc878"][index],
    glow: ["rgba(103, 217, 255, 0.28)", "rgba(196, 164, 255, 0.28)", "rgba(118, 230, 177, 0.28)", "rgba(255, 200, 120, 0.28)"][index],
    orbit: [-2.4, -0.75, 0.75, 2.4][index],
  }));
  let frame = 0;
  let animationFrame;
  let activeProject = -1;
  let hoveredProject = -1;
  let projectPoints = [];
  let projectTerminals = [];
  let projectSignalStartedAt = 0;
  let nextAutoProjectAt = performance.now() + 1200;
  let navigationTimer;

  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = bounds.width * pixelRatio;
    canvas.height = bounds.height * pixelRatio;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    projectTerminals = controls.map((control) => {
      const controlBounds = control.getBoundingClientRect();
      return {
        x: controlBounds.left + controlBounds.width / 2 - bounds.left,
        y: controlBounds.top + controlBounds.height / 2 - bounds.top,
      };
    });
  };

  const drawPath = (start, control, end, color, width, opacity = 1) => {
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.quadraticCurveTo(control.x, control.y, end.x, end.y);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.globalAlpha = opacity;
    context.stroke();
    context.globalAlpha = 1;
  };

  const drawSignal = (start, control, end, progress, color) => {
    const inverse = 1 - progress;
    const point = {
      x: inverse * inverse * start.x + 2 * inverse * progress * control.x + progress * progress * end.x,
      y: inverse * inverse * start.y + 2 * inverse * progress * control.y + progress * progress * end.y,
    };
    drawPath(start, control, point, color, 2.3, 0.95);
    context.beginPath();
    context.arc(point.x, point.y, 3.2, 0, Math.PI * 2);
    context.fillStyle = "#e7fcff";
    context.shadowBlur = 16;
    context.shadowColor = color;
    context.fill();
    context.shadowBlur = 0;
  };

  const projectScenePoint = (point, centerX, centerY, scale, rotation, tilt) => {
    const cosRotation = Math.cos(rotation);
    const sinRotation = Math.sin(rotation);
    const rotatedX = point.x * cosRotation + point.z * sinRotation;
    const rotatedZ = -point.x * sinRotation + point.z * cosRotation;
    const rotatedY = point.y * Math.cos(tilt) - rotatedZ * Math.sin(tilt);
    const depth = point.y * Math.sin(tilt) + rotatedZ * Math.cos(tilt);
    const perspective = 3.5 / (3.5 - depth);

    return {
      x: centerX + rotatedX * scale * perspective,
      y: centerY + rotatedY * scale * perspective,
      depth,
      perspective,
    };
  };

  const drawOrbit = (project, radiusX, radiusY, depthScale, phase, segments = 100) => {
    let previous = null;
    for (let index = 0; index <= segments; index += 1) {
      const angle = (index / segments) * Math.PI * 2;
      const point = project({
        x: Math.cos(angle) * radiusX,
        y: Math.sin(angle) * radiusY,
        z: Math.sin(angle + phase) * depthScale,
      });
      if (previous) {
        context.beginPath();
        context.moveTo(previous.x, previous.y);
        context.lineTo(point.x, point.y);
        context.strokeStyle = `rgba(103, 217, 255, ${0.1 + Math.max(0, point.depth) * 0.1})`;
        context.lineWidth = 0.75;
        context.stroke();
      }
      previous = point;
    }
  };

  const drawCore = (centerX, centerY, scale, rotation, tilt, now) => {
    const glow = context.createRadialGradient(centerX, centerY, 1, centerX, centerY, scale * 0.72);
    glow.addColorStop(0, "rgba(103, 217, 255, 0.22)");
    glow.addColorStop(0.55, "rgba(103, 217, 255, 0.07)");
    glow.addColorStop(1, "rgba(103, 217, 255, 0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(centerX, centerY, scale * 0.72, 0, Math.PI * 2);
    context.fill();

    const spin = reducedMotion.matches ? 0.35 : frame * 0.015;
    const vertices = [
      [0, -0.34, 0], [0.34, 0, 0], [0, 0.34, 0], [-0.34, 0, 0],
      [0, 0, 0.34], [0, 0, -0.34],
    ].map(([x, y, z]) => projectScenePoint({
      x: x * Math.cos(spin) + z * Math.sin(spin),
      y,
      z: -x * Math.sin(spin) + z * Math.cos(spin),
    }, centerX, centerY, scale, rotation, tilt));
    const faces = [
      [0, 1, 4], [0, 4, 3], [0, 3, 5], [0, 5, 1],
      [2, 4, 1], [2, 3, 4], [2, 5, 3], [2, 1, 5],
    ];

    faces.forEach((face, index) => {
      context.beginPath();
      context.moveTo(vertices[face[0]].x, vertices[face[0]].y);
      context.lineTo(vertices[face[1]].x, vertices[face[1]].y);
      context.lineTo(vertices[face[2]].x, vertices[face[2]].y);
      context.closePath();
      context.fillStyle = `rgba(103, 217, 255, ${index % 2 ? 0.07 : 0.12})`;
      context.fill();
      context.strokeStyle = "rgba(155, 238, 255, 0.7)";
      context.lineWidth = 1.1;
      context.stroke();
    });

    context.beginPath();
    context.ellipse(
      centerX,
      centerY,
      scale * 0.43,
      scale * 0.16,
      reducedMotion.matches ? 0.3 : now * 0.00015,
      0,
      Math.PI * 2,
    );
    context.strokeStyle = "rgba(103, 217, 255, 0.32)";
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = "#e7fcff";
    context.font = "600 9px SFMono-Regular, Consolas, monospace";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowBlur = 10;
    context.shadowColor = "#67d9ff";
    context.fillText("AI", centerX, centerY);
    context.shadowBlur = 0;
  };

  const drawProjectIcon = (index, x, y, radius, color, active, now) => {
    context.save();
    context.translate(x, y);
    const scale = radius / 12;
    context.scale(scale, scale);
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = active ? 1.8 : 1.25;
    context.lineCap = "round";
    context.lineJoin = "round";

    if (index === 0) {
      context.beginPath();
      context.moveTo(-8, -8);
      context.lineTo(0, -8);
      context.lineTo(0, 8);
      context.lineTo(-8, 8);
      context.closePath();
      context.moveTo(0, -8);
      context.lineTo(8, -8);
      context.lineTo(8, 8);
      context.lineTo(0, 8);
      context.stroke();
      context.beginPath();
      context.moveTo(-5, -3);
      context.lineTo(-2, -3);
      context.moveTo(3, -3);
      context.lineTo(6, -3);
      context.moveTo(-5, 1);
      context.lineTo(-2, 1);
      context.moveTo(3, 1);
      context.lineTo(6, 1);
      context.stroke();
    } else if (index === 1) {
      context.beginPath();
      context.arc(0, 0, 8, 0, Math.PI * 2);
      context.moveTo(-11, 0);
      context.lineTo(-5, 0);
      context.moveTo(5, 0);
      context.lineTo(11, 0);
      context.moveTo(0, -11);
      context.lineTo(0, -5);
      context.moveTo(0, 5);
      context.lineTo(0, 11);
      context.stroke();
      const scanY = reducedMotion.matches ? 0 : Math.sin(now * 0.006) * 5;
      context.beginPath();
      context.moveTo(-6, scanY);
      context.lineTo(6, scanY);
      context.stroke();
    } else if (index === 2) {
      context.beginPath();
      context.moveTo(-10, -5);
      context.lineTo(10, -5);
      context.moveTo(-10, 4);
      context.lineTo(10, 4);
      context.moveTo(-10, 10);
      context.lineTo(10, 10);
      context.stroke();
      [-7, 0, 6].forEach((xOffset, itemIndex) => {
        const boxHeight = itemIndex === 1 ? 7 : 5;
        context.strokeRect(xOffset - 2, -5 - boxHeight, 5, boxHeight);
      });
    } else {
      context.beginPath();
      context.moveTo(-9, 9);
      context.lineTo(-9, -8);
      context.moveTo(-9, 9);
      context.lineTo(10, 9);
      context.stroke();
      [-5, 0, 5].forEach((xOffset, barIndex) => {
        const barHeight = [6, 11, 15][barIndex];
        context.fillRect(xOffset - 1.5, 8 - barHeight, 3, barHeight);
      });
      context.beginPath();
      context.moveTo(-7, 1);
      context.lineTo(-1, -3);
      context.lineTo(4, -1);
      context.lineTo(9, -7);
      context.stroke();
    }

    context.restore();
  };

  const activateProject = (index, { announce = true, navigate = false } = {}) => {
    if (index < 0 || index >= projects.length) return;
    const project = projects[index];
    activeProject = index;
    hoveredProject = -1;
    projectSignalStartedAt = performance.now();
    nextAutoProjectAt = projectSignalStartedAt + (navigate ? 12000 : 4800);
    controls.forEach((control, controlIndex) => {
      control.classList.toggle("is-active", controlIndex === index);
      control.style.setProperty("--project-accent", projects[controlIndex].accent);
      control.style.setProperty("--project-accent-glow", projects[controlIndex].glow);
      if (controlIndex === index) control.setAttribute("aria-current", "location");
      else control.removeAttribute("aria-current");
    });

    if (networkRouting) networkRouting.textContent = `AI NAVIGATING · ${project.name}`;
    if (networkRouting) networkRouting.style.color = project.accent;
    canvas.setAttribute(
      "aria-label",
      `AI core routing to ${project.name}. Select a project station or use arrow keys to navigate the project orbit.`,
    );
    if (networkStatus && announce) {
      networkStatus.textContent = `AI signal routing to ${project.name}. Project details will open after the route is traced.`;
    }

    if (navigate) {
      window.clearTimeout(navigationTimer);
      if (!reducedMotion.matches) {
        navigationTimer = window.setTimeout(() => {
          history.pushState(null, "", project.href);
          document.querySelector(project.href)?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 1200);
      }
    }

    if (reducedMotion.matches) drawScene();
  };

  const drawScene = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const now = performance.now();
    context.clearRect(0, 0, width, height);

    const centerX = width / 2;
    const centerY = height * 0.48;
    const scale = Math.min(width * 0.36, height * 0.43);
    const rotation = reducedMotion.matches ? 0.24 : frame * 0.003;
    const tilt = 0.48;
    const project = (point) => projectScenePoint(point, centerX, centerY, scale, rotation, tilt);

    if (!reducedMotion.matches && now >= nextAutoProjectAt && projects.length) {
      activateProject((activeProject + 1) % projects.length, { announce: false });
    }

    const haze = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, scale * 1.65);
    haze.addColorStop(0, "rgba(103, 217, 255, 0.1)");
    haze.addColorStop(0.58, "rgba(39, 130, 159, 0.045)");
    haze.addColorStop(1, "rgba(7, 16, 24, 0)");
    context.fillStyle = haze;
    context.fillRect(0, 0, width, height);

    drawOrbit(project, 1.18, 0.72, 0.52, 0.6);
    drawOrbit(project, 0.84, 0.48, 0.72, -0.8, 84);

    const satellitePoints = projects.map((projectInfo, index) => {
      const angle = projectInfo.orbit + (reducedMotion.matches ? 0.18 : frame * 0.003);
      return project({
        x: Math.cos(angle) * 1.18,
        y: Math.sin(angle) * 0.72,
        z: Math.sin(angle) * 0.52,
      });
    });
    projectPoints = satellitePoints;

    projects.forEach((projectInfo, index) => {
      const point = satellitePoints[index];
      const terminal = projectTerminals[index] || point;
      const center = { x: centerX, y: centerY };
      const coreControl = {
        x: centerX + (point.x - centerX) * 0.3,
        y: centerY + (point.y - centerY) * 0.44,
      };
      const terminalControl = {
        x: (point.x + terminal.x) / 2,
        y: (point.y + terminal.y) / 2 - 8,
      };
      const active = index === activeProject;
      const color = projectInfo.accent;
      drawPath(center, coreControl, point, color, active ? 1.25 : 0.65, active ? 0.72 : 0.16);
      drawPath(point, terminalControl, terminal, color, active ? 1.1 : 0.55, active ? 0.52 : 0.1);

      if (active && projectSignalStartedAt) {
        const cycle = (now - projectSignalStartedAt) % 3000;
        if (cycle < 1500) {
          drawSignal(center, coreControl, point, cycle / 1500, color);
        } else {
          drawSignal(point, terminalControl, terminal, (cycle - 1500) / 1500, color);
        }
      }
    });

    drawCore(centerX, centerY, scale, rotation, tilt, now);

    for (let index = 0; index < 5; index += 1) {
      const angle = frame * 0.009 + index * ((Math.PI * 2) / 5);
      const particle = project({
        x: Math.cos(angle) * 1.18,
        y: Math.sin(angle) * 0.72,
        z: Math.sin(angle + 0.6) * 0.52,
      });
      context.beginPath();
      context.arc(particle.x, particle.y, index % 2 ? 1.5 : 2, 0, Math.PI * 2);
      context.fillStyle = "rgba(190, 245, 255, 0.9)";
      context.shadowBlur = 10;
      context.shadowColor = "#67d9ff";
      context.fill();
      context.shadowBlur = 0;
    }

    satellitePoints.forEach((point, index) => {
      const active = index === activeProject;
      const hovered = index === hoveredProject;
      const color = projects[index].accent;
      const radius = (active ? 14 : hovered ? 12 : 9) * point.perspective;

      context.globalAlpha = Math.max(0.48, 0.7 + point.depth * 0.22);
      context.beginPath();
      context.arc(point.x, point.y, radius + 5, 0, Math.PI * 2);
      context.fillStyle = color;
      context.globalAlpha = active ? 0.08 : 0.035;
      context.fill();
      context.globalAlpha = 1;

      context.beginPath();
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      context.fillStyle = "#08141d";
      context.strokeStyle = color;
      context.lineWidth = active ? 1.8 : 1.1;
      context.shadowBlur = active || hovered ? 19 : 9;
      context.shadowColor = color;
      context.fill();
      context.stroke();
      context.shadowBlur = 0;

      if (active || hovered) {
        const pulse = reducedMotion.matches ? 0 : Math.sin(now * 0.006) * 2;
        context.beginPath();
        context.arc(point.x, point.y, radius + 5 + pulse, 0, Math.PI * 2);
        context.strokeStyle = color;
        context.globalAlpha = 0.7;
        context.lineWidth = 0.9;
        context.stroke();
        context.globalAlpha = 1;
      }

      drawProjectIcon(index, point.x, point.y, radius * 0.8, color, active, now);
      context.globalAlpha = 1;
    });

    if (!reducedMotion.matches) {
      frame += 1;
      animationFrame = requestAnimationFrame(drawScene);
    }
  };

  const hitTestProject = (x, y) => {
    let nearest = -1;
    let nearestDistance = 25;
    projectPoints.forEach((point, index) => {
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    return nearest;
  };

  controls.forEach((control, index) => {
    control.style.setProperty("--project-accent", projects[index].accent);
    control.style.setProperty("--project-accent-glow", projects[index].glow);
    control.addEventListener("click", (event) => {
      if (!reducedMotion.matches) event.preventDefault();
      activateProject(index, { announce: true, navigate: true });
    });
  });

  canvas.addEventListener("pointermove", (event) => {
    const bounds = canvas.getBoundingClientRect();
    hoveredProject = hitTestProject(event.clientX - bounds.left, event.clientY - bounds.top);
    canvas.style.cursor = hoveredProject >= 0 ? "pointer" : "default";
    if (reducedMotion.matches) drawScene();
  });

  canvas.addEventListener("pointerleave", () => {
    hoveredProject = -1;
    if (reducedMotion.matches) drawScene();
  });

  canvas.addEventListener("click", (event) => {
    const bounds = canvas.getBoundingClientRect();
    const index = hitTestProject(event.clientX - bounds.left, event.clientY - bounds.top);
    if (index >= 0) activateProject(index, { announce: true, navigate: true });
  });

  canvas.addEventListener("keydown", (event) => {
    if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
      const next = activeProject < 0 ? 0 : (activeProject + step + projects.length) % projects.length;
      activateProject(next, { announce: true });
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activateProject(activeProject < 0 ? 0 : activeProject, { announce: true, navigate: true });
    }
  });

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (reducedMotion.matches) drawScene();
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      cancelAnimationFrame(animationFrame);
      drawScene();
      return;
    }
    drawScene();
  });
  drawScene();
}
