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

if (canvas) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The neural visualization requires a 2D canvas context.");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hemisphereSize = 54;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let frame = 0;
  let animationFrame;
  let selectedNode = -1;
  let hoveredNode = -1;
  let projectedNodes = [];
  let pulses = [];
  let pulseStartedAt = 0;
  let signalEndsAt = 0;
  let signalNodeCount = 0;

  const nodes = Array.from({ length: hemisphereSize * 2 }, (_, index) => {
    const side = index < hemisphereSize ? -1 : 1;
    const pointIndex = index % hemisphereSize;
    const y = 1 - ((pointIndex + 0.5) / hemisphereSize) * 2;
    const radius = Math.sqrt(1 - y * y);
    const angle = pointIndex * goldenAngle;

    return {
      x: side * 0.48 + Math.cos(angle) * radius * 0.52,
      y: y * 0.83,
      z: Math.sin(angle) * radius * 0.7,
    };
  });

  const edges = [];
  const neighbors = nodes.map(() => []);
  const edgeKeys = new Set();

  nodes.forEach((node, index) => {
    const closest = nodes
      .map((other, otherIndex) => ({
        index: otherIndex,
        distance: Math.hypot(node.x - other.x, node.y - other.y, node.z - other.z),
      }))
      .filter((other) => other.index !== index)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 4);

    closest.forEach(({ index: neighborIndex }) => {
      const key = `${Math.min(index, neighborIndex)}:${Math.max(index, neighborIndex)}`;
      if (edgeKeys.has(key)) return;
      edgeKeys.add(key);
      edges.push([index, neighborIndex]);
      neighbors[index].push(neighborIndex);
      neighbors[neighborIndex].push(index);
    });
  });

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

    const rotation = reducedMotion.matches ? 0.35 : frame * 0.0045;
    const tilt = -0.24;
    const scale = Math.min(width * 0.47, height * 0.49);
    const centerX = width / 2;
    const centerY = height * 0.51;
    const cosRotation = Math.cos(rotation);
    const sinRotation = Math.sin(rotation);
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);

    const project = (point) => {
      const rotatedX = point.x * cosRotation + point.z * sinRotation;
      const rotatedZ = -point.x * sinRotation + point.z * cosRotation;
      const rotatedY = point.y * cosTilt - rotatedZ * sinTilt;
      const depth = point.y * sinTilt + rotatedZ * cosTilt;
      const perspective = 3.8 / (3.8 - depth);

      return {
        x: centerX + rotatedX * scale * perspective,
        y: centerY + rotatedY * scale * perspective,
        depth,
        perspective,
      };
    };

    projectedNodes = nodes.map(project);

    const brainGlow = context.createRadialGradient(centerX, centerY, scale * 0.08, centerX, centerY, scale * 1.25);
    brainGlow.addColorStop(0, "rgba(103, 217, 255, 0.13)");
    brainGlow.addColorStop(0.62, "rgba(32, 132, 164, 0.07)");
    brainGlow.addColorStop(1, "rgba(7, 16, 24, 0)");
    context.fillStyle = brainGlow;
    context.beginPath();
    context.ellipse(centerX, centerY, scale * 1.08, scale * 0.91, 0, 0, Math.PI * 2);
    context.fill();

    [-1, 1].forEach((side) => {
      const lobe = project({ x: side * 0.48, y: 0, z: 0 });
      context.save();
      context.globalAlpha = 0.72;
      context.beginPath();
      context.ellipse(
        lobe.x,
        lobe.y,
        scale * 0.53 * lobe.perspective,
        scale * 0.82 * lobe.perspective,
        -rotation * 0.12,
        0,
        Math.PI * 2,
      );
      context.fillStyle = "rgba(18, 61, 77, 0.22)";
      context.fill();
      context.strokeStyle = "rgba(103, 217, 255, 0.13)";
      context.lineWidth = 1;
      context.stroke();
      context.restore();

    });

    const sortedEdges = edges
      .map(([from, to]) => ({
        from,
        to,
        depth: (projectedNodes[from].depth + projectedNodes[to].depth) / 2,
      }))
      .sort((a, b) => a.depth - b.depth);

    sortedEdges.forEach(({ from, to, depth }) => {
      const start = projectedNodes[from];
      const end = projectedNodes[to];
      const connectedToSelection = from === selectedNode || to === selectedNode;
      const opacity = Math.max(0.055, 0.11 + (depth + 1) * 0.11 + (connectedToSelection ? 0.2 : 0));
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(end.x, end.y);
      context.strokeStyle = `rgba(103, 217, 255, ${opacity})`;
      context.lineWidth = connectedToSelection ? 1.25 : 0.7;
      context.stroke();
    });

    const now = performance.now();
    pulses = pulses.filter((pulse) => now < pulse.startedAt + pulse.duration);
    pulses.forEach((pulse) => {
      const progress = (now - pulse.startedAt) / pulse.duration;
      if (progress < 0 || progress > 1) return;
      const start = projectedNodes[pulse.from];
      const end = projectedNodes[pulse.to];
      const signalX = start.x + (end.x - start.x) * progress;
      const signalY = start.y + (end.y - start.y) * progress;
      const trail = context.createLinearGradient(start.x, start.y, signalX, signalY);
      trail.addColorStop(0, "rgba(103, 217, 255, 0)");
      trail.addColorStop(1, "rgba(185, 246, 255, 0.95)");
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(signalX, signalY);
      context.strokeStyle = trail;
      context.lineWidth = 2;
      context.shadowBlur = 13;
      context.shadowColor = "#67d9ff";
      context.stroke();
      context.beginPath();
      context.arc(signalX, signalY, 2.8, 0, Math.PI * 2);
      context.fillStyle = "#e0fbff";
      context.fill();
      context.shadowBlur = 0;
    });

    [-1, 1].forEach((side) => {
      [-0.58, -0.18, 0.24, 0.6].forEach((groove) => {
        context.beginPath();
        for (let step = 0; step <= 20; step += 1) {
          const localY = -0.7 + (step / 20) * 1.4;
          const localX = groove + Math.sin(localY * 7 + groove * 5) * 0.035;
          const depth = Math.sqrt(Math.max(0, 1 - localX * localX - localY * localY));
          const point = project({
            x: side * 0.48 + localX * 0.52,
            y: localY * 0.83,
            z: depth * 0.7,
          });
          if (step === 0) context.moveTo(point.x, point.y);
          else context.lineTo(point.x, point.y);
        }
        context.strokeStyle = "rgba(151, 235, 255, 0.3)";
        context.lineWidth = 1.1;
        context.stroke();
      });
    });

    context.beginPath();
    for (let pointIndex = 0; pointIndex <= 32; pointIndex += 1) {
      const y = -0.8 + (pointIndex / 32) * 1.6;
      const z = 0.67 * Math.sqrt(Math.max(0, 1 - (y / 0.83) ** 2));
      const point = project({ x: 0, y, z });
      if (pointIndex === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    }
    context.lineCap = "round";
    context.strokeStyle = "rgba(3, 15, 23, 0.95)";
    context.lineWidth = 9;
    context.stroke();
    context.strokeStyle = "rgba(103, 217, 255, 0.44)";
    context.lineWidth = 1.5;
    context.stroke();

    if (pulseStartedAt && !pulses.length && now >= signalEndsAt) {
      if (networkStatus) {
        networkStatus.textContent = `SIGNAL COMPLETE · ${signalNodeCount} NEURONS REACHED`;
      }
      pulseStartedAt = 0;
    }

    nodes.forEach((_, index) => {
      const point = projectedNodes[index];
      const isSelected = index === selectedNode;
      const isHovered = index === hoveredNode;
      const radius = (2.1 + Math.max(0, point.depth) * 1.1) * point.perspective;

      context.globalAlpha = Math.max(0.35, 0.7 + point.depth * 0.25);
      if (isSelected || isHovered) {
        context.beginPath();
        context.arc(point.x, point.y, radius * (isSelected ? 4.2 : 3.2), 0, Math.PI * 2);
        context.strokeStyle = isSelected ? "rgba(185, 246, 255, 0.85)" : "rgba(103, 217, 255, 0.52)";
        context.lineWidth = 1.2;
        context.shadowBlur = 16;
        context.shadowColor = "#67d9ff";
        context.stroke();
      }

      context.beginPath();
      context.arc(point.x, point.y, radius * (isSelected ? 2.25 : isHovered ? 1.7 : 1), 0, Math.PI * 2);
      context.fillStyle = isSelected ? "#e0fbff" : "#8ce8ff";
      context.shadowBlur = (isSelected ? 25 : 10) * point.perspective;
      context.shadowColor = "#67d9ff";
      context.fill();
      context.shadowBlur = 0;
      context.globalAlpha = 1;
    });

    if (!reducedMotion.matches) {
      frame += 1;
      animationFrame = requestAnimationFrame(drawNetwork);
    }
  };

  const updateAccessibleSelection = (index, activate = false) => {
    selectedNode = index;
    const connectionCount = neighbors[index].length;
    canvas.setAttribute(
      "aria-label",
      `Neuron ${index + 1} of ${nodes.length} selected with ${connectionCount} connections. Press Enter or Space to send an electrical signal.`,
    );

    if (activate) {
      pulseStartedAt = performance.now();
      pulses = [];
      const queue = [{ index, level: 0 }];
      const visited = new Set([index]);

      while (queue.length) {
        const current = queue.shift();
        if (current.level >= 3) continue;

        neighbors[current.index].forEach((neighbor, order) => {
          if (!reducedMotion.matches) {
            pulses.push({
              from: current.index,
              to: neighbor,
              startedAt: pulseStartedAt + current.level * 360 + order * 48,
              duration: 520,
            });
          }
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push({ index: neighbor, level: current.level + 1 });
          }
        });
      }

      signalNodeCount = visited.size;
      signalEndsAt = reducedMotion.matches
        ? Number.POSITIVE_INFINITY
        : pulses.reduce(
            (latest, pulse) => Math.max(latest, pulse.startedAt + pulse.duration),
            pulseStartedAt,
          );
      if (networkStatus) {
        networkStatus.textContent = reducedMotion.matches
          ? `SIGNAL ROUTE · ${visited.size} NEURONS CONNECTED`
          : `SIGNAL FLOWING · NEURON ${index + 1} · ${visited.size} NEURONS`;
      }
    } else if (networkStatus) {
      networkStatus.textContent = `NEURON ${index + 1} SELECTED · PRESS ENTER TO SEND`;
    }

    if (reducedMotion.matches) drawNetwork();
  };

  const findNearestNeuron = (x, y) => {
    let nearestIndex = -1;
    let nearestDistance = 22;

    projectedNodes.forEach((point, index) => {
      if (point.depth < -0.35) return;
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });

    return nearestIndex;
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

  canvas.addEventListener("pointermove", (event) => {
    const bounds = canvas.getBoundingClientRect();
    hoveredNode = findNearestNeuron(event.clientX - bounds.left, event.clientY - bounds.top);
    canvas.style.cursor = hoveredNode >= 0 ? "pointer" : "crosshair";
    if (reducedMotion.matches) drawNetwork();
  });

  canvas.addEventListener("pointerleave", () => {
    hoveredNode = -1;
    if (reducedMotion.matches) drawNetwork();
  });

  canvas.addEventListener("click", (event) => {
    const bounds = canvas.getBoundingClientRect();
    const index = findNearestNeuron(event.clientX - bounds.left, event.clientY - bounds.top);
    if (index >= 0) updateAccessibleSelection(index, true);
  });

  canvas.addEventListener("keydown", (event) => {
    if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
      const next = selectedNode < 0 ? 0 : (selectedNode + direction + nodes.length) % nodes.length;
      updateAccessibleSelection(next);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      updateAccessibleSelection(selectedNode < 0 ? 0 : selectedNode, true);
    }
  });

  drawNetwork();
}
