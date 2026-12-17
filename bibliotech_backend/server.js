const path = require("path");
const { loadEnvFile } = require("node:process");

const caminhoEnv = path.resolve(__dirname, "../.env");
try {
  loadEnvFile(caminhoEnv);
} catch (err) {
  if (err.code !== "ENOENT") {
    throw err;
  }
}

const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../bibliotech_frontend")));

// Rota de checagem rápida do servidor (sem depender do banco)
app.get("/api/status", (req, res) => {
  res.json({ ok: true, mensagem: "Servidor Bibliotech ativo!" });
});

// --- USUÁRIOS ---
app.get("/api/usuarios", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, nome, cpf, email, criado_em FROM usuarios ORDER BY id DESC"
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar usuários." });
  }
});

app.post("/api/usuarios", async (req, res) => {
  const nome = (req.body.nome || "").trim();
  const cpfLimpo = (req.body.cpf || "").replace(/[.\-]/g, "").trim();
  const email = (req.body.email || "").trim().toLowerCase();

  if (!nome || !cpfLimpo || !email) {
    return res.status(400).json({ erro: "Preencha todos os campos obrigatórios!" });
  }

  if (!email.includes("@") || !email.includes("gmail.com")) {
    return res.status(400).json({ erro: "O E-mail deve conter @ e gmail.com!" });
  }

  if (!/^\d{11}$/.test(cpfLimpo)) {
    return res.status(400).json({ erro: "CPF inválido! Digite 11 números." });
  }

  try {
    const duplicado = await pool.query(
      `SELECT nome, cpf, email FROM usuarios
       WHERE LOWER(nome) = LOWER($1) OR cpf = $2 OR LOWER(email) = LOWER($3)`,
      [nome, cpfLimpo, email]
    );

    if (duplicado.rows.length > 0) {
      const row = duplicado.rows[0];
      if (row.nome.toLowerCase() === nome.toLowerCase()) {
        return res.status(409).json({ erro: "Nome de Usuário já existente." });
      }
      if (row.cpf === cpfLimpo) {
        return res.status(409).json({ erro: "Número de CPF já cadastrado." });
      }
      if (row.email.toLowerCase() === email) {
        return res.status(409).json({ erro: "Endereço de e-mail já cadastrado." });
      }
    }

    const insert = await pool.query(
      `INSERT INTO usuarios (nome, cpf, email)
       VALUES ($1, $2, $3)
       RETURNING id, nome, cpf, email, criado_em`,
      [nome, cpfLimpo, email]
    );

    res.status(201).json({
      mensagem: "Usuário Cadastrado com sucesso!",
      usuario: insert.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao cadastrar usuário no banco." });
  }
});

// --- LIVROS ---
app.get("/api/livros", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, titulo, autor, ano, status, cadastrado_em FROM livros ORDER BY id DESC"
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar livros." });
  }
});

app.post("/api/livros", async (req, res) => {
  const titulo = (req.body.titulo || "").trim();
  const autor = (req.body.autor || "").trim();
  const anoTexto = String(req.body.ano || "").trim();

  if (!titulo || !autor || !anoTexto) {
    return res.status(400).json({ erro: "Preencha todos os campos!" });
  }

  const ano = Number(anoTexto);
  if (!Number.isInteger(ano) || anoTexto === "") {
    return res.status(400).json({ erro: "Ano inválido!" });
  }

  try {
    const existe = await pool.query(
      "SELECT id FROM livros WHERE LOWER(titulo) = LOWER($1)",
      [titulo]
    );

    if (existe.rows.length > 0) {
      return res.status(409).json({ erro: "Esse Título já está cadastrado." });
    }

    const insert = await pool.query(
      `INSERT INTO livros (titulo, autor, ano, status)
       VALUES ($1, $2, $3, 'Disponível')
       RETURNING id, titulo, autor, ano, status, cadastrado_em`,
      [titulo, autor, ano]
    );

    res.status(201).json({
      mensagem: "Livro cadastrado com sucesso!",
      livro: insert.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao cadastrar livro no banco." });
  }
});

// --- EMPRÉSTIMO E DEVOLUÇÃO ---
app.post("/api/emprestimos/emprestar", async (req, res) => {
  const titulo = (req.body.titulo || "").trim();
  const autor = (req.body.autor || "").trim();
  const nomeUsuario = (req.body.usuario || "").trim();

  if (!titulo || !autor || !nomeUsuario) {
    return res.status(400).json({ erro: "Preencha todos os campos obrigatórios." });
  }

  try {
    const userRes = await pool.query(
      "SELECT nome FROM usuarios WHERE LOWER(nome) = LOWER($1)",
      [nomeUsuario]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({
        erro: "Esse Usuário não existe. Digite o nome de um usuário cadastrado."
      });
    }

    const livroRes = await pool.query(
      `SELECT id, status FROM livros
       WHERE LOWER(titulo) = LOWER($1) AND LOWER(autor) = LOWER($2)`,
      [titulo, autor]
    );
    if (livroRes.rows.length === 0) {
      return res.status(404).json({ erro: "Livro não encontrado!" });
    }

    const livro = livroRes.rows[0];
    if (livro.status.startsWith("Emprestado")) {
      return res.status(409).json({ erro: "Este livro já está emprestado." });
    }

    const novoStatus = `Emprestado por ${userRes.rows[0].nome}`;
    await pool.query("UPDATE livros SET status = $1 WHERE id = $2", [
      novoStatus,
      livro.id
    ]);

    res.json({ mensagem: "Livro emprestado com sucesso!", status: novoStatus });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao registrar empréstimo." });
  }
});

app.post("/api/emprestimos/devolver", async (req, res) => {
  const titulo = (req.body.titulo || "").trim();
  const autor = (req.body.autor || "").trim();
  const nomeUsuario = (req.body.usuario || "").trim();

  if (!titulo || !autor || !nomeUsuario) {
    return res.status(400).json({ erro: "Preencha todos os campos necessários." });
  }

  try {
    const userRes = await pool.query(
      "SELECT nome FROM usuarios WHERE LOWER(nome) = LOWER($1)",
      [nomeUsuario]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({
        erro: "Esse Usuário não existe. Digite o nome de um usuário cadastrado."
      });
    }

    const livroRes = await pool.query(
      `SELECT id, status FROM livros
       WHERE LOWER(titulo) = LOWER($1) AND LOWER(autor) = LOWER($2)`,
      [titulo, autor]
    );
    if (livroRes.rows.length === 0) {
      return res.status(404).json({ erro: "Livro não encontrado!" });
    }

    const livro = livroRes.rows[0];
    if (livro.status === "Disponível") {
      return res.status(409).json({ erro: "Este livro já está disponível." });
    }

    await pool.query("UPDATE livros SET status = 'Disponível' WHERE id = $1", [
      livro.id
    ]);

    res.json({ mensagem: "Livro devolvido!", status: "Disponível" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao registrar devolução." });
  }
});

app.put("/api/usuarios/:id", async (req, res) => {
  const id = Number(req.params.id);
  const nome = (req.body.nome || "").trim();
  const cpfLimpo = (req.body.cpf || "").replace(/[.\-]/g, "").trim();
  const email = (req.body.email || "").trim().toLowerCase();

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: "ID de usuário inválido." });
  }

  if (!nome || !cpfLimpo || !email) {
    return res.status(400).json({ erro: "Preencha todos os campos obrigatórios!" });
  }

  if (!email.includes("@") || !email.includes("gmail.com")) {
    return res.status(400).json({ erro: "O E-mail deve conter @ e gmail.com!" });
  }

  if (!/^\d{11}$/.test(cpfLimpo)) {
    return res.status(400).json({ erro: "CPF inválido! Digite 11 números." });
  }

  try {
    const atualRes = await pool.query(
      "SELECT id, nome FROM usuarios WHERE id = $1",
      [id]
    );
    if (atualRes.rows.length === 0) {
      return res.status(404).json({ erro: "Usuário não encontrado." });
    }

    const duplicado = await pool.query(
      `SELECT nome, cpf, email FROM usuarios
       WHERE id <> $1 AND (LOWER(nome) = LOWER($2) OR cpf = $3 OR LOWER(email) = LOWER($4))`,
      [id, nome, cpfLimpo, email]
    );

    if (duplicado.rows.length > 0) {
      const row = duplicado.rows[0];
      if (row.nome.toLowerCase() === nome.toLowerCase()) {
        return res.status(409).json({ erro: "Nome de Usuário já existente." });
      }
      if (row.cpf === cpfLimpo) {
        return res.status(409).json({ erro: "Número de CPF já cadastrado." });
      }
      if (row.email.toLowerCase() === email) {
        return res.status(409).json({ erro: "Endereço de e-mail já cadastrado." });
      }
    }

    const nomeAntigo = atualRes.rows[0].nome;

    const update = await pool.query(
      `UPDATE usuarios
       SET nome = $1, cpf = $2, email = $3
       WHERE id = $4
       RETURNING id, nome, cpf, email, criado_em`,
      [nome, cpfLimpo, email, id]
    );

    // Se o nome do usuário mudou e algum livro estiver emprestado para ele, atualiza o texto do status
    if (nomeAntigo.toLowerCase() !== nome.toLowerCase()) {
      await pool.query(
        `UPDATE livros
         SET status = 'Emprestado por ' || $1
         WHERE LOWER(status) = LOWER($2)`,
        [nome, `Emprestado por ${nomeAntigo}`]
      );
    }

    res.json({
      mensagem: "Usuário atualizado com sucesso!",
      usuario: update.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar usuário." });
  }
});

app.delete("/api/usuarios/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: "ID de usuário inválido." });
  }

  try {
    const userRes = await pool.query(
      "SELECT id, nome FROM usuarios WHERE id = $1",
      [id]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ erro: "Usuário não encontrado." });
    }

    const emprestimosAtivos = await pool.query(
      "SELECT id FROM livros WHERE LOWER(status) = LOWER($1)",
      [`Emprestado por ${userRes.rows[0].nome}`]
    );
    if (emprestimosAtivos.rows.length > 0) {
      return res.status(409).json({
        erro: "Não é possível excluir usuário com livro emprestado."
      });
    }

    await pool.query("DELETE FROM usuarios WHERE id = $1", [id]);
    res.json({ mensagem: "Usuário excluído com sucesso!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao excluir usuário." });
  }
});

// --- ATUALIZAR E EXCLUIR LIVRO ---
app.put("/api/livros/:id", async (req, res) => {
  const id = Number(req.params.id);
  const titulo = (req.body.titulo || "").trim();
  const autor = (req.body.autor || "").trim();
  const anoTexto = String(req.body.ano || "").trim();

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: "ID de livro inválido." });
  }

  if (!titulo || !autor || !anoTexto) {
    return res.status(400).json({ erro: "Preencha todos os campos!" });
  }

  const ano = Number(anoTexto);
  if (!Number.isInteger(ano) || anoTexto === "") {
    return res.status(400).json({ erro: "Ano inválido!" });
  }

  try {
    const existeLivro = await pool.query(
      "SELECT id FROM livros WHERE id = $1",
      [id]
    );
    if (existeLivro.rows.length === 0) {
      return res.status(404).json({ erro: "Livro não encontrado." });
    }

    const duplicado = await pool.query(
      "SELECT id FROM livros WHERE id <> $1 AND LOWER(titulo) = LOWER($2)",
      [id, titulo]
    );
    if (duplicado.rows.length > 0) {
      return res.status(409).json({ erro: "Esse Título já está cadastrado." });
    }

    const update = await pool.query(
      `UPDATE livros
       SET titulo = $1, autor = $2, ano = $3
       WHERE id = $4
       RETURNING id, titulo, autor, ano, status, cadastrado_em`,
      [titulo, autor, ano, id]
    );

    res.json({
      mensagem: "Livro atualizado com sucesso!",
      livro: update.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar livro." });
  }
});

app.delete("/api/livros/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: "ID de livro inválido." });
  }

  try {
    const livroRes = await pool.query(
      "SELECT id, status FROM livros WHERE id = $1",
      [id]
    );
    if (livroRes.rows.length === 0) {
      return res.status(404).json({ erro: "Livro não encontrado." });
    }

    if (livroRes.rows[0].status.startsWith("Emprestado")) {
      return res.status(409).json({
        erro: "Não é possível excluir um livro que está emprestado."
      });
    }

    await pool.query("DELETE FROM livros WHERE id = $1", [id]);
    res.json({ mensagem: "Livro excluído com sucesso!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao excluir livro." });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor Bibliotech rodando em http://localhost:${PORT}`);
});
