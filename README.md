# Bibliotech — Sistema de Gerenciamento de Biblioteca

Aplicação web full-stack desenvolvida para modernizar um sistema de gerenciamento de biblioteca originalmente criado em Java Swing. O projeto permite o cadastro, listagem, edição, exclusão (CRUD completo) e controle de empréstimos e devoluções de livros e usuários, com persistência em banco de dados relacional PostgreSQL.

---

## Tecnologias Utilizadas

- **Frontend:** HTML5, CSS3 e JavaScript (Vanilla JS com Fetch API)
- **Backend:** Node.js e Express
- **Banco de Dados:** PostgreSQL (integração via biblioteca `pg`)
- **Ferramentas auxiliares:** DBeaver (gerenciamento do banco) e VS Code

---

## Estrutura do Projeto

```text
bibliotech-web/
├── bibliotech_backend/
│   ├── db.js              # Configuração da conexão com o PostgreSQL
│   ├── package.json       # Dependências do Node.js
│   ├── schema.sql         # Script de criação das tabelas do banco
│   └── server.js          # Servidor Express e rotas da API REST
├── frontend/
│   ├── index.html         # Tela inicial de boas-vindas
│   ├── menu.html          # Menu principal de navegação
│   ├── cadastrar-livro.html
│   ├── cadastrar-usuario.html
│   ├── gerenciar-livros.html
│   ├── gerenciar-usuarios.html
│   ├── emprestimos.html
│   └── style.css          # Estilos compartilhados
├── .gitignore
└── README.md