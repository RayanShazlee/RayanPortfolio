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
const expandButton = document.querySelector(".network-expand");

if (canvas) {
  const context = canvas.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let expanded = false;
  let frame = 0;
  let animationFrame;

  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = bounds.width * ratio;
    canvas.height = bounds.height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const drawNetwork = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    context.clearRect(0, 0, width, height);

    const coreX = width / 2;
    const coreY = height / 2;
    const columns = expanded ? [0.09, 0.24, 0.39, 0.61, 0.76, 0.91] : [0.14, 0.31, 0.69, 0.86];
    const nodes = [];

    columns.forEach((column, columnIndex) => {
      const count = expanded ? (columnIndex % 2 === 0 ? 5 : 7) : 3;
      for (let row = 0; row < count; row += 1) {
        const y = height * (0.16 + (row * 0.68) / Math.max(count - 1, 1));
        const x = width * column;
        nodes.push({
          x,
          y,
          phase: columnIndex * 0.8 + row * 1.3,
        });
      }
    });

    context.lineWidth = 0.55;
    context.strokeStyle = "rgba(103, 217, 255, 0.28)";
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const nodeA = nodes[i];
        const nodeB = nodes[j];
        const distance = Math.hypot(nodeA.x - nodeB.x, nodeA.y - nodeB.y);
        if (distance < (expanded ? 105 : 82)) {
          context.beginPath();
          context.moveTo(nodeA.x, nodeA.y);
          context.lineTo(nodeB.x, nodeB.y);
          context.stroke();
        }
      }
    }

    nodes.forEach((node) => {
      const pulse = 0.5 + Math.sin(frame * 0.035 + node.phase) * 0.5;
      context.beginPath();
      context.arc(node.x, node.y, 2 + pulse * 2.2, 0, Math.PI * 2);
      context.fillStyle = `rgba(103, 217, 255, ${0.55 + pulse * 0.45})`;
      context.shadowBlur = 12;
      context.shadowColor = "#67d9ff";
      context.fill();
      context.shadowBlur = 0;
    });

    context.strokeStyle = "rgba(103, 217, 255, 0.14)";
    context.lineWidth = 1;
    for (let ring = 1; ring <= 3; ring += 1) {
      context.beginPath();
      context.arc(coreX, coreY, ring * (expanded ? 62 : 48) + Math.sin(frame * 0.02) * 3, 0, Math.PI * 2);
      context.stroke();
    }

    if (!reducedMotion.matches) {
      frame += 1;
      animationFrame = requestAnimationFrame(drawNetwork);
    }
  };

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (reducedMotion.matches) drawNetwork();
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      cancelAnimationFrame(animationFrame);
      drawNetwork();
      return;
    }
    drawNetwork();
  });
  drawNetwork();

  if (expandButton) {
    expandButton.addEventListener("click", () => {
      expanded = !expanded;
      expandButton.setAttribute("aria-pressed", String(expanded));
      expandButton.setAttribute("aria-label", expanded ? "Collapse neural network" : "Expand neural network");
      if (reducedMotion.matches) drawNetwork();
    });
  }
}
