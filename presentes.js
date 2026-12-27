// ==========================================
// 1. CONFIGURAÇÃO
// ==========================================

const FIREBASE_URL = "https://amigo-secreto-e336c-default-rtdb.firebaseio.com";
const VALOR_MIN = 40;
const VALOR_MAX = 75;
const MAX_PRESENTES = 3;

// Se quiser mostrar a data da troca, preencha entre as aspas (ex: "8 de janeiro de 2027")
const DATA_EVENTO = "31/12/26";

const participantes = [
  { nome: "Victor", senha: "1001" },
  { nome: "Eloá", senha: "4502" },
  { nome: "Emerson", senha: "0613" },
  { nome: "Joyce", senha: "0374" },
  { nome: "Selma", senha: "4265" },
  { nome: "Edivaldo", senha: "8626" },
  { nome: "Jocely", senha: "3047" },
  { nome: "Natália", senha: "8508" },
  { nome: "Glazi", senha: "9324" },
  { nome: "Petinha", senha: "1451" },
  { nome: "Sheyla", senha: "1419" },
  { nome: "Gustavo", senha: "1672" },
  { nome: "Clara", senha: "8013" },
  { nome: "Cecília", senha: "1547" },
  { nome: "Nete", senha: "6415" }
];

// ==========================================
// 2. ELEMENTOS E FUNÇÕES AUXILIARES
// ==========================================

const BASE_URL = FIREBASE_URL.trim().replace(/\/+$/, "");

const linhaData = document.getElementById("linha-data");
const textoData = document.getElementById("texto-data");
const textoValor = document.getElementById("texto-valor");

const loginBox = document.getElementById("login-box");
const formLogin = document.getElementById("form-login");
const inputLoginNome = document.getElementById("login-nome");
const inputLoginSenha = document.getElementById("login-senha");
const loginErro = document.getElementById("login-erro");

const minhaListaBox = document.getElementById("minha-lista-box");
const bannerTitulo = document.getElementById("banner-titulo");
const bannerContador = document.getElementById("banner-contador");
const btnSair = document.getElementById("btn-sair");
const meusPresentes = document.getElementById("meus-presentes");
const avisoLimite = document.getElementById("aviso-limite");

const formPresente = document.getElementById("form-presente");
const formPresenteTitulo = document.getElementById("form-presente-titulo");
const inputPresenteNome = document.getElementById("presente-nome");
const inputPresenteDetalhe = document.getElementById("presente-detalhe");
const inputPresenteLink = document.getElementById("presente-link");
const presenteErro = document.getElementById("presente-erro");
const btnSalvarPresente = document.getElementById("btn-salvar-presente");
const btnCancelarEdicao = document.getElementById("btn-cancelar-edicao");

const familiaContador = document.getElementById("familia-contador");
const btnAtualizar = document.getElementById("btn-atualizar");
const familiaErro = document.getElementById("familia-erro");
const listaFamilia = document.getElementById("lista-familia");

let presentesCache = {};
let participanteAtual = null;
let indiceEditando = null;
const abertos = new Set();

textoValor.textContent = `Valor sugerido: R$ ${VALOR_MIN} a R$ ${VALOR_MAX}`;
if (DATA_EVENTO.trim() !== "") {
  textoData.textContent = DATA_EVENTO.trim();
  linhaData.classList.remove("oculto");
}

const gerarChave = (texto) =>
  texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]/g, "_");

const mostrarErro = (el, texto) => {
  el.textContent = texto;
  el.classList.remove("oculto");
};

const esconderErro = (el) => {
  el.textContent = "";
  el.classList.add("oculto");
};

const normalizarLink = (texto) => {
  const limpo = texto.trim();
  if (!limpo) return "";
  const candidato = /^https?:\/\//i.test(limpo) ? limpo : `https://${limpo}`;
  try {
    const url = new URL(candidato);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (!url.hostname.includes(".")) return "";
    return url.href;
  } catch {
    return "";
  }
};

const obterLista = (chave) => {
  const bruto = presentesCache[chave];
  if (!bruto) return [];
  const lista = Array.isArray(bruto) ? bruto : Object.values(bruto);
  return lista.filter(
    (item) => item && typeof item.nome === "string" && item.nome.trim() !== ""
  );
};

// ==========================================
// 3. COMUNICAÇÃO COM O FIREBASE
// ==========================================

const carregarPresentes = async () => {
  esconderErro(familiaErro);
  try {
    const res = await fetch(`${BASE_URL}/presentes.json`, {
      cache: "no-store"
    });

    if (!res.ok) {
      throw new Error(
        "Não foi possível carregar as listas. Confira se atualizou as Regras no Firebase."
      );
    }

    presentesCache = (await res.json()) || {};
    renderizarFamilia();
    if (participanteAtual) renderizarMinhaLista();
  } catch (err) {
    mostrarErro(familiaErro, err.message);
    familiaContador.textContent = "Erro ao carregar";
  }
};

const salvarLista = async (chave, novaLista) => {
  const res = await fetch(`${BASE_URL}/presentes/${chave}.json`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(novaLista)
  });

  if (!res.ok) {
    throw new Error(
      "Não foi possível salvar no Firebase. Confira as Regras e tente novamente."
    );
  }

  presentesCache[chave] = novaLista;
};

// ==========================================
// 4. RENDERIZAÇÃO
// ==========================================

const cancelarEdicao = () => {
  indiceEditando = null;
  inputPresenteNome.value = "";
  inputPresenteDetalhe.value = "";
  inputPresenteLink.value = "";
  formPresenteTitulo.textContent = "Adicionar sugestão";
  btnSalvarPresente.textContent = "Adicionar presente";
  btnCancelarEdicao.classList.add("oculto");
  esconderErro(presenteErro);
};

const atualizarVisibilidadeForm = (total) => {
  const cheio = total >= MAX_PRESENTES;
  if (cheio && indiceEditando === null) {
    avisoLimite.classList.remove("oculto");
    formPresente.classList.add("oculto");
  } else {
    avisoLimite.classList.add("oculto");
    formPresente.classList.remove("oculto");
  }
};

const renderizarMinhaLista = () => {
  const chave = gerarChave(participanteAtual.nome);
  const lista = obterLista(chave);

  bannerTitulo.textContent = `Lista de ${participanteAtual.nome}`;
  bannerContador.textContent = `${lista.length} de ${MAX_PRESENTES} presentes`;

  meusPresentes.innerHTML = "";

  if (lista.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "aviso-vazio";
    vazio.textContent =
      "Você ainda não adicionou nenhum presente. Preencha o formulário abaixo!";
    meusPresentes.appendChild(vazio);
  } else {
    lista.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "presente-card";

      const num = document.createElement("div");
      num.className = "presente-numero";
      num.textContent = String(index + 1);

      const conteudo = document.createElement("div");
      conteudo.className = "presente-conteudo";

      const titulo = document.createElement("p");
      titulo.className = "presente-titulo";
      titulo.textContent = item.nome;
      conteudo.appendChild(titulo);

      if (item.detalhe && item.detalhe.trim() !== "") {
        const detalhe = document.createElement("p");
        detalhe.className = "presente-detalhe";
        detalhe.textContent = item.detalhe;
        conteudo.appendChild(detalhe);
      }

      const linkSeguro = item.link ? normalizarLink(item.link) : "";
      if (linkSeguro) {
        const link = document.createElement("a");
        link.className = "presente-link";
        link.href = linkSeguro;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Ver link de referência ↗";
        conteudo.appendChild(link);
      }

      const acoes = document.createElement("div");
      acoes.className = "presente-acoes";

      const btnEditar = document.createElement("button");
      btnEditar.type = "button";
      btnEditar.className = "btn-icone";
      btnEditar.textContent = "Editar";
      btnEditar.addEventListener("click", () => {
        indiceEditando = index;
        inputPresenteNome.value = item.nome;
        inputPresenteDetalhe.value = item.detalhe || "";
        inputPresenteLink.value = item.link || "";
        formPresenteTitulo.textContent = `Editando presente ${index + 1}`;
        btnSalvarPresente.textContent = "Salvar alterações";
        btnCancelarEdicao.classList.remove("oculto");
        esconderErro(presenteErro);
        atualizarVisibilidadeForm(lista.length);
        formPresente.scrollIntoView({ behavior: "smooth", block: "center" });
        inputPresenteNome.focus();
      });

      const btnExcluir = document.createElement("button");
      btnExcluir.type = "button";
      btnExcluir.className = "btn-icone excluir";
      btnExcluir.textContent = "✕";
      btnExcluir.title = "Remover presente";
      btnExcluir.addEventListener("click", async () => {
        const confirmou = confirm(`Remover "${item.nome}" da sua lista?`);
        if (!confirmou) return;

        esconderErro(presenteErro);
        btnExcluir.disabled = true;

        try {
          const novaLista = obterLista(chave).filter((_, i) => i !== index);
          await salvarLista(chave, novaLista);
          cancelarEdicao();
          renderizarMinhaLista();
          renderizarFamilia();
        } catch (err) {
          mostrarErro(presenteErro, err.message);
          btnExcluir.disabled = false;
        }
      });

      acoes.appendChild(btnEditar);
      acoes.appendChild(btnExcluir);

      card.appendChild(num);
      card.appendChild(conteudo);
      card.appendChild(acoes);
      meusPresentes.appendChild(card);
    });
  }

  atualizarVisibilidadeForm(lista.length);
};

const renderizarFamilia = () => {
  listaFamilia.innerHTML = "";
  let comSugestao = 0;

  participantes.forEach((p) => {
    const chave = gerarChave(p.nome);
    const lista = obterLista(chave);
    const temLista = lista.length > 0;
    if (temLista) comSugestao++;

    const itemEl = document.createElement("div");
    itemEl.className = abertos.has(chave) ? "familia-item aberto" : "familia-item";

    const header = document.createElement("button");
    header.type = "button";
    header.className = "familia-header";

    const nomeEl = document.createElement("span");
    nomeEl.className = "familia-nome";
    nomeEl.textContent = p.nome;

    const direita = document.createElement("span");
    direita.className = "familia-direita";

    const badge = document.createElement("span");
    badge.className = temLista ? "badge ok" : "badge pendente";
    badge.textContent = temLista
      ? `✓ ${lista.length}/${MAX_PRESENTES}`
      : "Aguardando";

    const seta = document.createElement("span");
    seta.className = "seta";
    seta.textContent = "▾";

    direita.appendChild(badge);
    direita.appendChild(seta);

    header.appendChild(nomeEl);
    header.appendChild(direita);

    header.addEventListener("click", () => {
      if (abertos.has(chave)) {
        abertos.delete(chave);
        itemEl.classList.remove("aberto");
      } else {
        abertos.add(chave);
        itemEl.classList.add("aberto");
      }
    });

    const corpo = document.createElement("div");
    corpo.className = "familia-corpo";

    if (!temLista) {
      const vazio = document.createElement("p");
      vazio.className = "familia-presente-detalhe";
      vazio.textContent = "Essa pessoa ainda não adicionou sugestões.";
      corpo.appendChild(vazio);
    } else {
      lista.forEach((presente, i) => {
        const bloco = document.createElement("div");
        bloco.className = "familia-presente";

        const titulo = document.createElement("p");
        titulo.className = "familia-presente-titulo";
        titulo.textContent = `${i + 1}. ${presente.nome}`;
        bloco.appendChild(titulo);

        if (presente.detalhe && presente.detalhe.trim() !== "") {
          const detalhe = document.createElement("p");
          detalhe.className = "familia-presente-detalhe";
          detalhe.textContent = presente.detalhe;
          bloco.appendChild(detalhe);
        }

        const linkSeguro = presente.link ? normalizarLink(presente.link) : "";
        if (linkSeguro) {
          const link = document.createElement("a");
          link.className = "presente-link";
          link.href = linkSeguro;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "Ver link de referência ↗";
          bloco.appendChild(link);
        }

        corpo.appendChild(bloco);
      });
    }

    itemEl.appendChild(header);
    itemEl.appendChild(corpo);
    listaFamilia.appendChild(itemEl);
  });

  familiaContador.textContent = `${comSugestao} de ${participantes.length} já enviaram sugestões`;
};

// ==========================================
// 5. EVENTOS
// ==========================================

inputLoginNome.addEventListener("input", () => esconderErro(loginErro));
inputLoginSenha.addEventListener("input", () => esconderErro(loginErro));
inputPresenteNome.addEventListener("input", () => esconderErro(presenteErro));
inputPresenteLink.addEventListener("input", () => esconderErro(presenteErro));

formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  esconderErro(loginErro);

  const chaveDigitada = gerarChave(inputLoginNome.value);
  const participante = participantes.find(
    (p) => gerarChave(p.nome) === chaveDigitada
  );

  if (!participante) {
    mostrarErro(loginErro, "Nome não encontrado. Confira se digitou igual ao sorteio.");
    return;
  }

  if (inputLoginSenha.value.trim() !== participante.senha.trim()) {
    mostrarErro(loginErro, "Código incorreto. Confira o código que você recebeu.");
    return;
  }

  participanteAtual = participante;
  cancelarEdicao();
  await carregarPresentes();
  loginBox.classList.add("oculto");
  minhaListaBox.classList.remove("oculto");
});

btnSair.addEventListener("click", () => {
  participanteAtual = null;
  cancelarEdicao();
  inputLoginNome.value = "";
  inputLoginSenha.value = "";
  esconderErro(loginErro);
  minhaListaBox.classList.add("oculto");
  loginBox.classList.remove("oculto");
});

btnCancelarEdicao.addEventListener("click", () => {
  cancelarEdicao();
  renderizarMinhaLista();
});

formPresente.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!participanteAtual) return;

  esconderErro(presenteErro);

  const nome = inputPresenteNome.value.trim();
  const detalhe = inputPresenteDetalhe.value.trim();
  const linkBruto = inputPresenteLink.value.trim();

  if (!nome) {
    mostrarErro(presenteErro, "Digite o nome do presente.");
    return;
  }

  const link = linkBruto ? normalizarLink(linkBruto) : "";
  if (linkBruto && !link) {
    mostrarErro(
      presenteErro,
      "Link inválido. Cole o endereço completo (ex: https://...) ou deixe em branco."
    );
    return;
  }

  const chave = gerarChave(participanteAtual.nome);
  const listaAtual = obterLista(chave);

  if (indiceEditando === null && listaAtual.length >= MAX_PRESENTES) {
    mostrarErro(presenteErro, `Você já adicionou o limite de ${MAX_PRESENTES} presentes.`);
    return;
  }

  btnSalvarPresente.disabled = true;
  btnSalvarPresente.textContent = "Salvando...";

  try {
    const item = { nome, detalhe, link };
    const novaLista = [...listaAtual];

    if (indiceEditando !== null) {
      novaLista[indiceEditando] = item;
    } else {
      novaLista.push(item);
    }

    await salvarLista(chave, novaLista);
    cancelarEdicao();
    renderizarMinhaLista();
    renderizarFamilia();
  } catch (err) {
    mostrarErro(presenteErro, err.message);
    btnSalvarPresente.textContent =
      indiceEditando !== null ? "Salvar alterações" : "Adicionar presente";
  } finally {
    btnSalvarPresente.disabled = false;
  }
});

btnAtualizar.addEventListener("click", () => {
  carregarPresentes();
});

carregarPresentes();