// ==========================================
// 1. CONFIGURAÇÃO (EDITE AQUI)
// ==========================================

// Cole a URL do seu Realtime Database
const FIREBASE_URL = "https://amigo-secreto-e336c-default-rtdb.firebaseio.com";

// Lista de participantes.
// O código (senha) evita que alguém digite o nome de outra pessoa sem querer
// e gaste a única chance dela. Se não quiser usar, deixe senha: "" em todos.
const participantes = [
  { nome: "Victor", senha: "1001"},
  { nome: "Eloá", senha: "4502"},
  { nome: "Emerson", senha: "0613"},
  { nome: "Joyce", senha: "0374"},
  { nome: "Selma", senha: "4265"},
  { nome: "Edivaldo", senha: "8626"},
  { nome: "Jocely", senha: "3047"},
  { nome: "Natália", senha: "8508"},
  { nome: "Glazi", senha: "9324"},
  { nome: "Petinha", senha: "1451"},
  { nome: "Sheyla", senha: "1419"},
  { nome: "Gustavo", senha: "1672"},
  { nome: "Clara", senha: "8013"},
  { nome: "Cecília", senha: "1547"},
  { nome: "Nete", senha: "6415"}
];

// ==========================================
// 2. ELEMENTOS E FUNÇÕES AUXILIARES
// ==========================================

const BASE_URL = FIREBASE_URL.trim().replace(/\/+$/, "");

const formSorteio = document.getElementById("form-sorteio");
const telaInicial = document.getElementById("tela-inicial");
const telaResultado = document.getElementById("tela-resultado");
const inputNome = document.getElementById("nome");
const inputSenha = document.getElementById("senha");
const grupoSenha = document.getElementById("grupo-senha");
const msgErro = document.getElementById("erro");
const btnSortear = document.getElementById("btn-sortear");
const statusSorteio = document.getElementById("status-sorteio");
const listaParticipantes = document.getElementById("lista-participantes");
const amigoNome = document.getElementById("amigo-nome");
const btnVoltar = document.getElementById("btn-voltar");

// Remove acentos e caracteres proibidos em chaves do Firebase
const gerarChave = (texto) =>
  texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]/g, "_");

const mostrarErro = (texto) => {
  msgErro.textContent = texto;
  msgErro.classList.remove("oculto");
};

const esconderErro = () => {
  msgErro.textContent = "";
  msgErro.classList.add("oculto");
};

// Monta um ciclo fechado aleatório: ninguém tira a si mesmo e ninguém repete
const gerarPares = (lista) => {
  const indices = lista.map((_, i) => i);

  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const pares = {};
  for (let i = 0; i < indices.length; i++) {
    const quemTira = lista[indices[i]];
    const quemFoiTirado = lista[indices[(i + 1) % indices.length]];
    pares[gerarChave(quemTira.nome)] = quemFoiTirado.nome;
  }

  return pares;
};

// ==========================================
// 3. COMUNICAÇÃO COM O FIREBASE
// ==========================================

let jaTirouCache = {};

const garantirSorteioCriado = async () => {
  const resIniciado = await fetch(`${BASE_URL}/sorteio/iniciado.json`, {
    cache: "no-store"
  });

  if (!resIniciado.ok) {
    throw new Error("Não foi possível conectar ao Firebase. Confira a URL e as regras.");
  }

  const iniciado = await resIniciado.json();
  if (iniciado === true) return;

  const pares = gerarPares(participantes);

  const resPares = await fetch(`${BASE_URL}/sorteio/pares.json`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pares)
  });

  if (!resPares.ok) {
    throw new Error("Erro ao salvar o sorteio no Firebase. Atualize a página.");
  }

  const resFlag = await fetch(`${BASE_URL}/sorteio/iniciado.json`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(true)
  });

  if (!resFlag.ok) {
    throw new Error("Erro ao finalizar inicialização do sorteio.");
  }
};

const renderizarParticipantes = () => {
  listaParticipantes.innerHTML = "";
  let totalQueSortearam = 0;

  participantes.forEach((p) => {
    const chave = gerarChave(p.nome);
    const jaSorteou = Boolean(jaTirouCache[chave]);
    if (jaSorteou) totalQueSortearam++;

    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = jaSorteou ? "chip sorteado" : "chip";
    chip.textContent = jaSorteou ? `${p.nome} ✓` : p.nome;
    chip.disabled = jaSorteou;

    if (!jaSorteou) {
      chip.addEventListener("click", () => {
        inputNome.value = p.nome;
        esconderErro();
        if (usaSenha) inputSenha.focus();
      });
    }

    listaParticipantes.appendChild(chip);
  });

  statusSorteio.textContent = `Já sortearam: ${totalQueSortearam} de ${participantes.length}`;
};

const atualizarStatus = async () => {
  const res = await fetch(`${BASE_URL}/sorteio/jaTirou.json`, {
    cache: "no-store"
  });

  if (!res.ok) {
    throw new Error("Erro ao carregar quem já sorteou.");
  }

  jaTirouCache = (await res.json()) || {};
  renderizarParticipantes();
};

// ==========================================
// 4. INICIALIZAÇÃO
// ==========================================

const usaSenha = participantes.some((p) => p.senha && p.senha.trim() !== "");
if (!usaSenha) {
  grupoSenha.classList.add("oculto");
}

const chavesUnicas = new Set(participantes.map((p) => gerarChave(p.nome)));
const temNomeVazio = participantes.some((p) => !gerarChave(p.nome));
const urlConfigurada =
  BASE_URL !== "" && !BASE_URL.includes("COLE_AQUI");

const configValida =
  urlConfigurada &&
  participantes.length >= 2 &&
  !temNomeVazio &&
  chavesUnicas.size === participantes.length;

renderizarParticipantes();

const iniciar = async () => {
  if (!urlConfigurada) {
    btnSortear.disabled = true;
    statusSorteio.textContent = "Aguardando configuração";
    mostrarErro("Cole a URL do Firebase na linha FIREBASE_URL do script.js.");
    return;
  }

  if (participantes.length < 2 || temNomeVazio) {
    btnSortear.disabled = true;
    mostrarErro("Adicione pelo menos 2 participantes válidos no script.js.");
    return;
  }

  if (chavesUnicas.size !== participantes.length) {
    btnSortear.disabled = true;
    mostrarErro("Existem nomes duplicados ou parecidos demais no script.js.");
    return;
  }

  btnSortear.disabled = true;
  try {
    await garantirSorteioCriado();
    await atualizarStatus();
    btnSortear.disabled = false;
  } catch (err) {
    statusSorteio.textContent = "Erro de conexão";
    mostrarErro(err.message);
  }
};

iniciar();

// ==========================================
// 5. EVENTOS
// ==========================================

inputNome.addEventListener("input", esconderErro);
inputSenha.addEventListener("input", esconderErro);

formSorteio.addEventListener("submit", async (e) => {
  e.preventDefault();
  esconderErro();

  if (!configValida) return;

  const chaveDigitada = gerarChave(inputNome.value);
  const participante = participantes.find(
    (p) => gerarChave(p.nome) === chaveDigitada
  );

  if (!participante) {
    mostrarErro("Nome não encontrado. Confira se digitou igual à lista.");
    return;
  }

  if (participante.senha && participante.senha.trim() !== "") {
    if (inputSenha.value.trim() !== participante.senha.trim()) {
      mostrarErro("Código incorreto. Confira o código que você recebeu.");
      return;
    }
  }

  const confirmou = confirm(
    `Você é mesmo ${participante.nome}?\nCada pessoa só pode sortear uma única vez.`
  );
  if (!confirmou) return;

  btnSortear.disabled = true;
  btnSortear.textContent = "Sorteando...";

  try {
    // 1. Confirma no servidor se essa pessoa já sorteou
    const resJaTirou = await fetch(
      `${BASE_URL}/sorteio/jaTirou/${chaveDigitada}.json`,
      { cache: "no-store" }
    );

    if (!resJaTirou.ok) {
      throw new Error("Erro ao verificar seu sorteio. Tente novamente.");
    }

    if ((await resJaTirou.json()) === true) {
      await atualizarStatus();
      mostrarErro("Você já realizou seu sorteio e não pode sortear novamente.");
      return;
    }

    // 2. Busca quem ela tirou (ainda sem exibir na tela)
    const resPar = await fetch(
      `${BASE_URL}/sorteio/pares/${chaveDigitada}.json`,
      { cache: "no-store" }
    );

    if (!resPar.ok) {
      throw new Error("Erro ao consultar o sorteio. Tente novamente.");
    }

    const nomeSorteado = await resPar.json();
    if (!nomeSorteado) {
      throw new Error("Sorteio não encontrado no banco. Recarregue a página.");
    }

    // 3. Trava definitivamente no Firebase ANTES de mostrar o nome
    const resTrava = await fetch(
      `${BASE_URL}/sorteio/jaTirou/${chaveDigitada}.json`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(true)
      }
    );

    if (resTrava.status === 401 || resTrava.status === 403) {
      await atualizarStatus();
      mostrarErro("Você já realizou seu sorteio e não pode sortear novamente.");
      return;
    }

    if (!resTrava.ok) {
      throw new Error("Não foi possível registrar seu sorteio. Tente novamente.");
    }

    // 4. Trava confirmada: exibe o resultado uma única vez
    amigoNome.textContent = nomeSorteado;
    telaInicial.classList.add("oculto");
    telaResultado.classList.remove("oculto");
  } catch (err) {
    mostrarErro(err.message || "Falha de conexão. Tente novamente.");
  } finally {
    btnSortear.disabled = false;
    btnSortear.textContent = "Sortear meu amigo secreto";
  }
});

btnVoltar.addEventListener("click", async () => {
  telaResultado.classList.add("oculto");
  telaInicial.classList.remove("oculto");
  inputNome.value = "";
  inputSenha.value = "";
  amigoNome.textContent = "";
  esconderErro();

  try {
    await atualizarStatus();
  } catch {
    // Atualiza na próxima visita
  }
});