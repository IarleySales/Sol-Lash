# SOL LASH

Sistema de gerenciamento para salão de beleza.

## Sobre o projeto

O **SOL LASH** é uma aplicação web desenvolvida para auxiliar na administração de um salão de beleza, facilitando o controle de clientes, serviços, agendamentos e informações financeiras.

O sistema foi desenvolvido com foco em praticidade, organização e facilidade de utilização, permitindo que a administração do estabelecimento seja realizada em um único ambiente.

## Funcionalidades

- **Autenticação:** acesso ao sistema por meio de usuário e senha.
- **Dashboard:** visualização de informações gerais do estabelecimento.
- **Clientes:** cadastro, consulta, edição e exclusão de clientes.
- **Serviços:** gerenciamento dos serviços oferecidos pelo salão.
- **Agendamentos:** organização e acompanhamento dos horários e atendimentos.
- **Financeiro:** registro e consulta de movimentações financeiras.

## Tecnologias utilizadas

### Frontend
- HTML5
- CSS3
- JavaScript

### Backend
- Node.js
- Express
- Express Session
- Bcrypt.js

### Banco de dados
- PostgreSQL
- Supabase

### Hospedagem
- Render

## Estrutura do projeto

```text
SOL-LASH/
│
├── backend/
│   ├── database/
│   ├── routes/
│   └── server.js
│
├── frontend/
│   ├── css/
│   ├── js/
│   └── index.html
│
├── docs/
│   └── imagens/
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── Readme.md
├── alterar-senha.js
└── criar-usuarios.js
```

## Como executar localmente

### 1. Pré-requisitos

Antes de começar, é necessário ter instalado:

- Node.js
- npm
- Git

### 2. Clonar o repositório

```bash
git clone https://github.com/IarleySales/Sol-Lash.git
```

Entre na pasta do projeto:

```bash
cd Sol-Lash
```

### 3. Instalar as dependências

```bash
npm install
```

### 4. Configurar as variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto, utilizando o `.env.example` como referência.

Configure as seguintes variáveis:

```env
DB_USER=
DB_HOST=
DB_NAME=
DB_PASSWORD=
DB_PORT=5432
DB_SSL=true

SESSION_SECRET=

PORT=3000
```

Preencha os valores de acordo com a configuração do banco de dados. Não compartilhe o arquivo `.env` nem publique suas credenciais.

### 5. Executar a aplicação

Para iniciar o servidor:

```bash
npm start
```

Para acessar localmente, abra:

```text
http://localhost:3000
```

## Demonstração online

O SOL LASH está disponível para acesso pela internet:

**[Acessar SOL LASH](https://sol-lash.onrender.com)**

## Banco de dados

O projeto utiliza PostgreSQL hospedado no Supabase.

As informações de conexão são configuradas por meio de variáveis de ambiente, evitando a exposição de credenciais no código-fonte.

## Segurança

O projeto implementa mecanismos de segurança, incluindo:

- Autenticação por usuário e senha.
- Armazenamento de senhas utilizando hash com bcrypt.
- Gerenciamento de sessões.
- Cookies com configuração HTTP Only.
- Consultas parametrizadas ao banco de dados.
- Variáveis de ambiente para proteger credenciais e configurações sensíveis.

## Objetivo acadêmico

O SOL LASH foi desenvolvido como projeto acadêmico, com o objetivo de aplicar conhecimentos de desenvolvimento web, integração com banco de dados, organização de sistemas e implementação de funcionalidades de gerenciamento.

---

**Desenvolvido por Iarley Sales.**
