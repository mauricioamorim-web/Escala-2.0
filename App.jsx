import { useState, useEffect } from "react";
import { db, auth } from "./firebase";
import {
  doc,
  setDoc,
  getDoc
} from "firebase/firestore";

import {
  GoogleAuthProvider,
  signInWithPopup
} from "firebase/auth";

const regras = {
  "Líder Plantão": ["ANALISTA DE OPERAÇÕES SENIOR", "LIDER DE OPERAÇÕES"],
  "Primeiro Atendimento": ["ANALISTA DE OPERAÇÕES JUNIOR"],
  "Especialista": ["PLENO", "SENIOR"],
  "Emergenciais": ["SUPERVISOR DE OPERAÇÕES"]
};

export default function App() {

  const [user, setUser] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [schedule, setSchedule] = useState({});
  const [month, setMonth] = useState(2);
  const [year, setYear] = useState(2026);

  // 🔐 LOGIN
  async function login() {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    setUser(result.user);
  }

  // 📥 CARREGAR
  async function carregar() {
    const snap = await getDoc(doc(db, "escala", "mes"));
    if (snap.exists()) setSchedule(snap.data().schedule);
  }

  // 💾 SALVAR
  async function salvar() {
    await setDoc(doc(db, "escala", "mes"), { schedule });
    alert("Salvo na nuvem");
  }

  useEffect(() => {
    carregar();
  }, []);

  // 📅 DIAS (sábado/domingo)
  function diasMes() {
    const dias = [];
    const total = new Date(year, month + 1, 0).getDate();

    for (let i = 1; i <= total; i++) {
      const d = new Date(year, month, i);
      if (d.getDay() === 0 || d.getDay() === 6) {
        dias.push({
          key: `${i}-${month}`,
          label: d.toLocaleDateString("pt-BR", {
            weekday: "long",
            day: "numeric",
            month: "long"
          }),
          sabado: d.getDay() === 6
        });
      }
    }
    return dias;
  }

  // 🤖 AUTOESCALA INTELIGENTE
  function autoEscala() {
    let nova = {};
    let carga = {};

    diasMes().forEach(dia => {

      let usados = [];

      Object.keys(regras).forEach(role => {

        const qtd = role === "Primeiro Atendimento"
          ? (dia.sabado ? 4 : 2)
          : (role === "Especialista"
            ? (dia.sabado ? 4 : 2)
            : 1);

        const candidatos = employees
          .filter(e =>
            regras[role].some(c => e.cargo.includes(c))
          )
          .sort((a, b) =>
            (carga[a.name] || 0) - (carga[b.name] || 0)
          );

        for (let i = 0; i < qtd; i++) {

          const escolhido = candidatos.find(e =>
            !usados.includes(e.name)
          );

          if (escolhido) {
            const key = `${dia.key}-${role}-${i}`;
            nova[key] = escolhido.name;
            usados.push(escolhido.name);
            carga[escolhido.name] = (carga[escolhido.name] || 0) + 1;
          }
        }
      });

    });

    setSchedule(nova);
  }

  if (!user) {
    return (
      <div style={{ padding: 40 }}>
        <h1>Escala Corporativa</h1>
        <button onClick={login}>Entrar com Google</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h2>Escala - {user.email}</h2>

      <button onClick={autoEscala}>AutoEscala</button>
      <button onClick={salvar}>Salvar</button>

      <div style={{ display: "flex", gap: 20, marginTop: 20 }}>

        {diasMes().map(dia => (
          <div key={dia.key} style={{ border: "1px solid #ccc", padding: 10 }}>

            <h4>{dia.label}</h4>

            {Object.keys(regras).map(role => {

              const qtd = role === "Primeiro Atendimento"
                ? (dia.sabado ? 4 : 2)
                : (role === "Especialista"
                  ? (dia.sabado ? 4 : 2)
                  : 1);

              return (
                <div key={role}>
                  <b>{role}</b>

                  {Array.from({ length: qtd }).map((_, i) => {
                    const key = `${dia.key}-${role}-${i}`;

                    return (
                      <select
                        key={i}
                        value={schedule[key] || ""}
                        onChange={(e) => {

                          const nome = e.target.value;

                          const jaUsado = Object.entries(schedule)
                            .some(([k, v]) =>
                              k.startsWith(dia.key) && v === nome
                            );

                          if (jaUsado) {
                            alert("Já usado no dia");
                            return;
                          }

                          setSchedule({
                            ...schedule,
                            [key]: nome
                          });
                        }}
                      >
                        <option value="">Selecionar</option>

                        {employees
                          .filter(e =>
                            regras[role].some(c => e.cargo.includes(c))
                          )
                          .map(e => (
                            <option key={e.id} value={e.name}>
                              {e.name}
                            </option>
                          ))}
                      </select>
                    );
                  })}
                </div>
              );
            })}

          </div>
        ))}

      </div>
    </div>
  );
}