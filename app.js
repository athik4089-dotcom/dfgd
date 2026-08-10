const $ = selector =>
  document.querySelector(selector);

async function api(url, options = {}) {

  const response =
    await fetch(url, {
      headers: {
        "Content-Type":
          "application/json"
      },
      ...options
    });

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.error ||
      "Request failed"
    );
  }

  return data;
}


/* =========================
   LOAD HOSPITALS
========================= */

let hospitals = [];

async function loadHospitals() {

  hospitals =
    await api("/api/hospitals");

  const hospitalSelect =
    $("#hospital");

  hospitals.forEach(hospital => {

    hospitalSelect.insertAdjacentHTML(
      "beforeend",

      `<option value="${hospital.id}">
        ${hospital.id}. ${hospital.name}
      </option>`
    );

  });


  $("#hospitalGrid").innerHTML =
    hospitals.map(hospital => `

      <article class="hospital-card glass">

        <h3>
          🏥 ${hospital.id}.
          ${hospital.name}
        </h3>

        <p>
          ${hospital.address}
        </p>

        ${
          hospital.phone
          ?
          `<p>
             ☎ ${hospital.phone}
           </p>`
          :
          ""
        }

        <div class="card-actions">

          <a
            href="${hospital.map}"
            target="_blank"
          >
            📍 Location
          </a>

          ${
            hospital.phone
            ?
            `<a
               href="tel:${hospital.phone.replace(
                 /[^0-9+]/g,
                 ""
               )}"
             >
               ☎ Call
             </a>`
            :
            ""
          }

        </div>

      </article>

    `).join("");
}


/* =========================
   DOCTOR SELECTION
========================= */

$("#hospital").addEventListener(
  "change",
  async event => {

    const hospitalId =
      event.target.value;

    const doctorSelect =
      $("#doctor");

    doctorSelect.disabled = true;

    doctorSelect.innerHTML =
      "<option>Loading...</option>";

    if (!hospitalId) {

      doctorSelect.innerHTML =
        "<option>Select hospital first</option>";

      return;
    }

    const doctors =
      await api(
        `/api/doctors/${hospitalId}`
      );

    doctorSelect.innerHTML =
      `
        <option value="">
          Select available doctor
        </option>
      `;

    doctors
      .filter(doctor => doctor.available)
      .forEach(doctor => {

        doctorSelect.insertAdjacentHTML(
          "beforeend",

          `<option value="${doctor.name}">
            Dr. ${doctor.name}
          </option>`
        );

      });

    doctorSelect.disabled = false;
  }
);


/* =========================
   TOKEN BOOKING
========================= */

$("#tokenForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    const result =
      $("#tokenResult");

    result.classList.remove(
      "hidden"
    );

    result.textContent =
      "Generating token...";

    try {

      const data =
        await api(
          "/api/tokens",
          {
            method: "POST",

            body: JSON.stringify({

              patientName:
                $("#patientName")
                  .value
                  .trim(),

              phone:
                $("#phone")
                  .value
                  .trim(),

              hospitalId:
                $("#hospital")
                  .value,

              doctor:
                $("#doctor")
                  .value
            })
          }
        );


      result.innerHTML = `

        <div>
          ✅ Token Generated
        </div>

        <div class="token">
          ${data.token.token}
        </div>

        <div>
          ${data.token.hospital}
          <br>
          Dr. ${data.token.doctor}
        </div>

        <small>
          ${
            data.whatsapp.sent
            ?
            "WhatsApp notification sent."
            :
            "WhatsApp notification requires Twilio configuration."
          }
        </small>

      `;

      $("#tokenForm").reset();

      $("#doctor").disabled = true;

    } catch (error) {

      result.innerHTML =
        `❌ ${error.message}`;
    }
  }
);


/* =========================
   MEDICINE MODE
========================= */

const modeBtn =
  $("#modeBtn");

modeBtn.addEventListener(
  "click",
  () => {

    document.body.classList.toggle(
      "medicine-mode"
    );

    if (
      document.body.classList.contains(
        "medicine-mode"
      )
    ) {

      modeBtn.textContent =
        "🔴 Queue Mode";

    } else {

      modeBtn.textContent =
        "💊 Medicine Mode";
    }
  }
);


/* =========================
   MEDICINE REMINDERS
========================= */

let reminders =
  JSON.parse(
    localStorage.getItem(
      "smartcare-reminders"
    ) || "[]"
  );


function renderReminders() {

  $("#reminders").innerHTML =
    reminders
      .map(
        (reminder, index) => `

        <div class="reminder">

          <span>
            💊
            <b>
              ${reminder.name}
            </b>

            •
            ${reminder.time}
          </span>

          <button
            onclick="removeReminder(${index})"
          >
            ✕
          </button>

        </div>

      `
      )
      .join("")
      ||
      "<p>No reminders yet.</p>";
}


window.removeReminder =
  index => {

    reminders.splice(
      index,
      1
    );

    localStorage.setItem(
      "smartcare-reminders",
      JSON.stringify(reminders)
    );

    renderReminders();
  };


$("#medicineForm").addEventListener(
  "submit",
  event => {

    event.preventDefault();

    reminders.push({

      name:
        $("#medName").value,

      time:
        $("#medTime").value

    });

    localStorage.setItem(
      "smartcare-reminders",
      JSON.stringify(reminders)
    );

    event.target.reset();

    renderReminders();

    document.body.classList.add(
      "medicine-mode"
    );

    modeBtn.textContent =
      "🔴 Queue Mode";
  }
);


/* =========================
   AI HELPER
========================= */

$("#aiForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    const question =
      $("#aiQuestion")
        .value
        .trim();

    if (!question) return;

    $("#aiAnswer").textContent =
      "Thinking...";

    try {

      const data =
        await api(
          "/api/ai-help",
          {
            method: "POST",

            body: JSON.stringify({
              question
            })
          }
        );

      $("#aiAnswer")
        .textContent =
        data.answer;

    } catch (error) {

      $("#aiAnswer")
        .textContent =
        error.message;
    }
  }
);


/* =========================
   PARALLAX
========================= */

document
  .querySelectorAll(".parallax")
  .forEach(element => {

    window.addEventListener(
      "scroll",
      () => {

        const speed =
          Number(
            element.dataset.speed ||
            0.08
          );

        element.style.transform =
          `translateY(
            ${window.scrollY * speed * -1}px
          )`;
      },
      {
        passive: true
      }
    );
  });


renderReminders();

loadHospitals();
