document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  // Accessible mobile navigation
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.getElementById("primary-nav");

  const closeMenu = () => {
    if (!menuButton || !nav) return;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
    nav.classList.remove("is-open");
  };

  if (menuButton && nav) {
    menuButton.addEventListener("click", () => {
      const isOpen = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!isOpen));
      menuButton.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
      nav.classList.toggle("is-open", !isOpen);
    });

    nav.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });

    document.addEventListener("click", (event) => {
      if (!nav.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 760) closeMenu();
    });
  }

  // Display opening status using Oman local time (Asia/Muscat).
  const status = document.getElementById("opening-status");
  if (!status) return;

  const getOmanTime = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Muscat",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date());

    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      day: days[values.weekday],
      minutes: Number(values.hour) * 60 + Number(values.minute)
    };
  };

  const schedule = {
    0: [[480, 810], [960, 1410]],
    1: [[480, 810], [960, 1410]],
    2: [[480, 810], [960, 1410]],
    3: [[480, 810], [960, 1410]],
    4: [[480, 810], [960, 1410]],
    5: [[960, 1410]],
    6: [[480, 810], [960, 1410]]
  };

  const formatTime = (minutes) => {
    const hour24 = Math.floor(minutes / 60);
    const minute = minutes % 60;
    const suffix = hour24 >= 12 ? "PM" : "AM";
    const hour12 = hour24 % 12 || 12;
    return hour12 + (minute ? ":" + String(minute).padStart(2, "0") : ":00") + " " + suffix;
  };

  const updateOpeningStatus = () => {
    const now = getOmanTime();
    const todayHours = schedule[now.day] || [];
    const todayRow = document.querySelector('.hours-list [data-day="' + now.day + '"]');
    document.querySelectorAll(".hours-list li").forEach((row) => row.classList.remove("today"));
    if (todayRow) todayRow.classList.add("today");

    const current = todayHours.find(([start, end]) => now.minutes >= start && now.minutes < end);
    status.classList.remove("is-open", "is-closed");

    if (current) {
      status.textContent = "Open now · Closes " + formatTime(current[1]);
      status.classList.add("is-open");
      return;
    }

    const nextOpening = todayHours.find(([start]) => now.minutes < start);
    if (nextOpening) {
      status.textContent = "Closed · Opens " + formatTime(nextOpening[0]);
    } else {
      status.textContent = "Closed for today";
    }
    status.classList.add("is-closed");
  };

  updateOpeningStatus();
  window.setInterval(updateOpeningStatus, 60 * 1000);
});