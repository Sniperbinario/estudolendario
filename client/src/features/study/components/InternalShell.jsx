import { useEffect, useMemo, useState } from "react";
import { Brand } from "../../marketing/components/Brand";
import { StudyIcon } from "./StudyIcon";
import "../styles/redesign.css";

// Each group has its own accent ("tone") so every area of the app gets its own color.
const groups = [
  {
    label: null,
    tone: "blue",
    items: [
      { screen: "modulos", icon: "home", label: "Início" },
      { screen: "editalCompleto", icon: "file", label: "Edital" },
    ],
  },
  {
    label: "Estudar",
    tone: "mint",
    items: [
      { screen: "escolherMateria", icon: "questions", label: "Questões" },
      { screen: "flashcards", icon: "cards", label: "Flashcards" },
      { screen: "simulados", icon: "target", label: "Simulados" },
      { screen: "resumos", icon: "note", label: "Meus resumos" },
    ],
  },
  {
    label: "Plano",
    tone: "blue",
    items: [
      { screen: "meuCronograma", icon: "calendar", label: "Cronograma" },
      { screen: "revisao", icon: "repeat", label: "Revisões" },
      { screen: "pendencias", icon: "alert", label: "Pendências" },
    ],
  },
  {
    label: "Evolução",
    tone: "violet",
    items: [
      { screen: "desempenho", icon: "chart", label: "Indicadores" },
    ],
  },
];

// Bottom tab bar on phones: the screens used every day, plus "Mais" to open the full menu.
const tabs = [
  { screen: "modulos", icon: "home", label: "Início" },
  { screen: "escolherMateria", icon: "questions", label: "Questões" },
  { screen: "meuCronograma", icon: "calendar", label: "Plano" },
  { screen: "revisao", icon: "repeat", label: "Revisões" },
];

const aliases = {
  questoes: "escolherMateria",
  resultadoQuestoes: "escolherMateria",
  simuladoAndamento: "simulados",
  resultadoSimulado: "simulados",
  meusSimulados: "simulados",
  historicoEstudo: "meuCronograma",
  cronograma: "meuCronograma",
  gerarCronograma: "meuCronograma",
  materialApoio: "editalCompleto",
  cronometro: "cronometro",
  desafio: "modulos",
};

export default function InternalShell({ children, screen, examName, user, profileName, pendingCount = 0, onNavigate, onChangeExam, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [compactMenu, setCompactMenu] = useState(() => {
    try { return localStorage.getItem("study-menu-compact") === "true"; } catch { return false; }
  });
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("study-theme") || "light"; } catch { return "light"; }
  });
  const active = aliases[screen] || screen;
  const firstName = useMemo(() => {
    const source = String(profileName || user?.displayName || "Estudante").trim();
    return source.split(/\s+/)[0] || "Estudante";
  }, [profileName, user]);

  useEffect(() => {
    try { localStorage.setItem("study-theme", theme); } catch {}
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    try { localStorage.setItem("study-menu-compact", String(compactMenu)); } catch {}
  }, [compactMenu]);

  const navigate = (next) => {
    onNavigate(next);
    setMenuOpen(false);
  };

  return (
    <div className={`study-shell is-${theme}${compactMenu ? " is-menu-compact" : ""}`}>
      <aside className={`study-sidebar ${menuOpen ? "is-open" : ""}`}>
        <div className="study-sidebar__brand">
          <Brand />
          <button className="study-sidebar__compact-toggle" type="button" onClick={() => setCompactMenu((value) => !value)} aria-expanded={!compactMenu} aria-controls="study-sidebar-nav" aria-label={compactMenu ? "Expandir menu" : "Recolher menu"} title={compactMenu ? "Expandir menu" : "Recolher menu"}><StudyIcon name={compactMenu ? "panelExpand" : "panelCollapse"} size={19} /></button>
        </div>
        <button className="study-sidebar__close" onClick={() => setMenuOpen(false)} aria-label="Fechar menu"><StudyIcon name="close" /></button>

        <button className="study-goal" onClick={onChangeExam} aria-label="Trocar concurso" title={examName}>
          <span className="study-goal__mark"><StudyIcon name="target" size={16} /></span>
          <span><small>Objetivo atual</small><strong>{examName}</strong></span>
          <StudyIcon name="chevron" size={15} />
        </button>

        <nav className="study-nav" id="study-sidebar-nav" aria-label="Navegação da área de estudos">
          {groups.map((group, index) => (
            <div className={`study-nav__group is-tone-${group.tone}`} key={group.label || index}>
              {group.label && <span className="study-nav__label">{group.label}</span>}
              {group.items.map((item) => (
                <button key={item.screen} className={active === item.screen ? "is-active" : ""} onClick={() => navigate(item.screen)} aria-label={item.screen === "pendencias" && pendingCount ? `${item.label}: ${pendingCount}` : item.label} title={item.label}>
                  <StudyIcon name={item.icon} />
                  <span>{item.label}</span>
                  {item.screen === "pendencias" && pendingCount > 0 && <b className="study-nav__badge">{pendingCount > 99 ? "99+" : pendingCount}</b>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <button className={`study-focus-button ${active === "cronometro" ? "is-active" : ""}`} onClick={() => navigate("cronometro")} aria-label="Modo foco: abrir cronômetro" title="Modo foco">
          <StudyIcon name="timer" size={17} />
          <span><strong>Modo foco</strong><small>Cronômetro de estudo</small></span>
        </button>

        <button className="study-theme-toggle" onClick={() => setTheme((value) => value === "light" ? "dark" : "light")} aria-label={theme === "light" ? "Modo escuro" : "Modo claro"}>
          <StudyIcon name={theme === "light" ? "moon" : "sun"} size={17} />
          <span>{theme === "light" ? "Modo escuro" : "Modo claro"}</span>
        </button>

        <div className="study-sidebar__account">
          <button className="study-user" onClick={() => navigate("minhaConta")} aria-label="Minha conta">
            <span className="study-user__avatar">{firstName.slice(0, 1).toUpperCase()}</span>
            <span><strong>{firstName}</strong><small>Minha conta</small></span>
          </button>
          <button className="study-logout" onClick={onLogout} aria-label="Sair"><StudyIcon name="logout" /></button>
        </div>
      </aside>

      {menuOpen && <button className="study-shell__overlay" onClick={() => setMenuOpen(false)} aria-label="Fechar menu" />}

      <div className="study-workspace">
        <header className="study-mobile-header">
          <button onClick={() => setMenuOpen(true)} aria-label="Abrir menu"><StudyIcon name="menu" /></button>
          <Brand />
          <button onClick={() => navigate("minhaConta")} aria-label="Minha conta"><StudyIcon name="user" /></button>
        </header>
        <main className="study-shell__content">{children}</main>
      </div>

      <nav className="study-tabbar" aria-label="Navegação principal">
        {tabs.map((tab) => (
          <button key={tab.screen} className={active === tab.screen ? "is-active" : ""} onClick={() => navigate(tab.screen)} aria-current={active === tab.screen ? "page" : undefined}>
            <StudyIcon name={tab.icon} size={20} />
            <span>{tab.label}</span>
            {tab.screen === "meuCronograma" && pendingCount > 0 && <b className="study-tabbar__dot" aria-hidden="true" />}
          </button>
        ))}
        <button onClick={() => setMenuOpen(true)} aria-label="Abrir menu completo">
          <StudyIcon name="menu" size={20} />
          <span>Mais</span>
        </button>
      </nav>
    </div>
  );
}
