-- Execute primeiro no banco 'postgres' para criar o banco do projeto:
-- CREATE DATABASE bibliotech;

-- Depois conecte-se ao banco 'bibliotech' e execute as tabelas abaixo:

CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL UNIQUE,
    cpf VARCHAR(11) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS livros (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL UNIQUE,
    autor VARCHAR(150) NOT NULL,
    ano INT NOT NULL,
    status VARCHAR(120) NOT NULL DEFAULT 'Disponível',
    cadastrado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
