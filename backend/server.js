
const path = require('path');

require('dotenv').config({
    path: path.resolve(__dirname, '../.env')
});

const express = require('express');
const cors = require('cors');
const pool = require('./database/connection');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const connectPgSimple = require('connect-pg-simple');

const app = express();

app.set('trust proxy', 1);

const PORT = process.env.PORT || 3000;
// ==========================================
// CONFIGURAÇÕES DO SERVIDOR
// ==========================================

app.use(cors());
app.use(express.json());

// SERVIR OS ARQUIVOS DO FRONTEND
app.use(express.static(path.join(__dirname, '../frontend')));

// ==========================================
// CONFIGURAÇÃO DE SESSÃO
// ==========================================

const PgSession = connectPgSimple(session);

app.use(session({
    store: new PgSession({
        pool: pool,
        tableName: 'sessoes',
        createTableIfMissing: true,
        ttl: 8 * 60 * 60
    }),

    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 8
    }
}));

// ==========================================
// PROTEÇÃO DE AUTENTICAÇÃO
// ==========================================

function exigirLogin(req, res, next) {
    if (!req.session.usuario) {
        return res.status(401).json({
            mensagem: 'Acesso não autorizado. Faça login.'
        });
    }

    next();
}

// PROTEGER ROTAS DA API
app.use('/api', (req, res, next) => {
    const rotasPublicas = [
        '/login',
        '/me',
        '/logout',
        '/status',
        '/teste-banco'
    ];

    if (rotasPublicas.includes(req.path)) {
        return next();
    }

    exigirLogin(req, res, next);
});

// ==========================================
// ROTAS PRINCIPAIS
// ==========================================

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// TESTE DA API
app.get('/api/status', (req, res) => {
    res.json({
        servidor: 'online',
        mensagem: 'API funcionando corretamente!'
    });
});

// ==========================================
// CLIENTES
// ==========================================

// LISTAR CLIENTES
app.get('/api/clientes', async (req, res) => {
    try {
        const resultado = await pool.query(
            'SELECT * FROM clientes ORDER BY nome ASC'
        );

        res.json(resultado.rows);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao buscar clientes.'
        });
    }
});

// CADASTRAR CLIENTE
app.post('/api/clientes', async (req, res) => {
    try {
        const { nome, telefone, observacoes } = req.body;

        if (!nome) {
            return res.status(400).json({
                mensagem: 'O nome da cliente é obrigatório.'
            });
        }

        const resultado = await pool.query(
            `INSERT INTO clientes (nome, telefone, observacoes)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [nome, telefone, observacoes]
        );

        res.status(201).json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao cadastrar cliente.'
        });
    }
});

// EDITAR CLIENTE
app.put('/api/clientes/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { nome, telefone, observacoes } = req.body;

        if (!nome) {
            return res.status(400).json({
                mensagem: 'O nome da cliente é obrigatório.'
            });
        }

        const resultado = await pool.query(
            `UPDATE clientes
             SET nome = $1, telefone = $2, observacoes = $3
             WHERE id = $4
             RETURNING *`,
            [nome, telefone, observacoes, id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Cliente não encontrada.'
            });
        }

        res.json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao editar cliente.'
        });
    }
});

// EXCLUIR CLIENTE
app.delete('/api/clientes/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await pool.query(
            'DELETE FROM clientes WHERE id = $1 RETURNING *',
            [id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Cliente não encontrada.'
            });
        }

        res.json({
            mensagem: 'Cliente excluída com sucesso!'
        });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao excluir cliente. Verifique se ela possui agendamentos.'
        });
    }
});

// ==========================================
// SERVIÇOS
// ==========================================

// LISTAR SERVIÇOS
app.get('/api/servicos', async (req, res) => {
    try {
        const resultado = await pool.query(`
            SELECT
                id,
                nome,
                descricao,
                preco,
                duracao_minutos AS duracao_min,
                ativo
            FROM servicos
            WHERE ativo = TRUE
            ORDER BY nome ASC
        `);

        res.json(resultado.rows);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao buscar serviços.'
        });
    }
});

// CADASTRAR SERVIÇO
app.post('/api/servicos', async (req, res) => {
    try {
        const { nome, descricao, preco, duracao_min } = req.body;

        if (!nome || preco === undefined || !duracao_min) {
            return res.status(400).json({
                mensagem: 'Preencha nome, preço e duração.'
            });
        }

        const resultado = await pool.query(
            `INSERT INTO servicos (nome, descricao, preco, duracao_minutos)
             VALUES ($1, $2, $3, $4)
             RETURNING id, nome, descricao, preco,
                       duracao_minutos AS duracao_min, ativo`,
            [nome, descricao || null, preco, duracao_min]
        );

        res.status(201).json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao cadastrar serviço.'
        });
    }
});

// EDITAR SERVIÇO
app.put('/api/servicos/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { nome, descricao, preco, duracao_min } = req.body;

        if (!nome || preco === undefined || !duracao_min) {
            return res.status(400).json({
                mensagem: 'Preencha nome, preço e duração.'
            });
        }

        const resultado = await pool.query(
            `UPDATE servicos
             SET nome = $1, descricao = $2, preco = $3,
                 duracao_minutos = $4
             WHERE id = $5
             RETURNING id, nome, descricao, preco,
                       duracao_minutos AS duracao_min, ativo`,
            [nome, descricao || null, preco, duracao_min, id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Serviço não encontrado.'
            });
        }

        res.json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao editar serviço.'
        });
    }
});

// EXCLUIR SERVIÇO (DESATIVAR)
app.delete('/api/servicos/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await pool.query(
            `UPDATE servicos
             SET ativo = FALSE
             WHERE id = $1 AND ativo = TRUE
             RETURNING id`,
            [id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Serviço não encontrado.'
            });
        }

        res.json({
            mensagem: 'Serviço desativado com sucesso!'
        });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao desativar serviço.'
        });
    }
});

// ==========================================
// AGENDAMENTOS
// ==========================================

// LISTAR AGENDAMENTOS
app.get('/api/agendamentos', async (req, res) => {
    try {
        const resultado = await pool.query(`
            SELECT
                a.id,
                a.cliente_id,
                a.servico_id,
                a.usuario_id,
                c.nome AS cliente_nome,
                c.telefone,
                s.nome AS servico,
                a.data,
                a.horario,
                a.valor,
                a.status,
                a.observacoes
            FROM agendamentos a
            JOIN clientes c ON a.cliente_id = c.id
            JOIN servicos s ON a.servico_id = s.id
            ORDER BY a.data ASC, a.horario ASC
        `);

        res.json(resultado.rows);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao buscar agendamentos.'
        });
    }
});

// CADASTRAR AGENDAMENTO
app.post('/api/agendamentos', async (req, res) => {
    try {
        const {
            cliente_nome,
            servico,
            data,
            horario,
            valor,
            status,
            observacoes
        } = req.body;

        if (!cliente_nome || !servico || !data || !horario || valor === undefined) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos obrigatórios.'
            });
        }

        const cliente = await pool.query(
            'SELECT id FROM clientes WHERE nome = $1',
            [cliente_nome]
        );

        if (cliente.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Cliente não encontrada.'
            });
        }

        const servicoEncontrado = await pool.query(
            'SELECT id FROM servicos WHERE nome = $1 AND ativo = TRUE',
            [servico]
        );

        if (servicoEncontrado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Serviço não encontrado ou inativo.'
            });
        }

        const resultado = await pool.query(`
            INSERT INTO agendamentos
                (cliente_id, servico_id, usuario_id, data, horario, valor, status, observacoes)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
        `, [
            cliente.rows[0].id,
            servicoEncontrado.rows[0].id,
            req.session.usuario.id,
            data,
            horario,
            valor,
            status || 'agendado',
            observacoes || null
        ]);

        res.status(201).json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao cadastrar agendamento.'
        });
    }
});

// EDITAR AGENDAMENTO
app.put('/api/agendamentos/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const {
            cliente_nome,
            servico,
            data,
            horario,
            valor,
            status,
            observacoes
        } = req.body;

        const cliente = await pool.query(
            'SELECT id FROM clientes WHERE nome = $1',
            [cliente_nome]
        );

        if (cliente.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Cliente não encontrada.'
            });
        }

        const servicoEncontrado = await pool.query(
            'SELECT id FROM servicos WHERE nome = $1',
            [servico]
        );

        if (servicoEncontrado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Serviço não encontrado.'
            });
        }

        const resultado = await pool.query(`
            UPDATE agendamentos
            SET cliente_id = $1,
                servico_id = $2,
                data = $3,
                horario = $4,
                valor = $5,
                status = $6,
                observacoes = $7
            WHERE id = $8
            RETURNING *
        `, [
            cliente.rows[0].id,
            servicoEncontrado.rows[0].id,
            data,
            horario,
            valor,
            status,
            observacoes || null,
            id
        ]);

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Agendamento não encontrado.'
            });
        }

        res.json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao editar agendamento.'
        });
    }
});

// EXCLUIR AGENDAMENTO
app.delete('/api/agendamentos/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await pool.query(
            'DELETE FROM agendamentos WHERE id = $1 RETURNING id',
            [id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Agendamento não encontrado.'
            });
        }

        res.json({
            mensagem: 'Agendamento excluído com sucesso!'
        });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao excluir agendamento.'
        });
    }
});

// ==========================================
// FINANCEIRO
// ==========================================

// LISTAR MOVIMENTAÇÕES
app.get('/api/financeiro', async (req, res) => {
    try {
        const resultado = await pool.query(`
            SELECT *
            FROM movimentacoes
            ORDER BY data DESC, id DESC
        `);

        res.json(resultado.rows);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao buscar movimentações.'
        });
    }
});

// CADASTRAR MOVIMENTAÇÃO
app.post('/api/financeiro', async (req, res) => {
    try {
        const { descricao, tipo, valor, data, forma_pagamento } = req.body;

        if (!descricao || !tipo || !valor || !data) {
            return res.status(400).json({
                mensagem: 'Preencha os campos obrigatórios.'
            });
        }

        const formasPagamento = {
            'Pix': 'pix',
            'Dinheiro': 'dinheiro',
            'Cartão de crédito': 'cartao',
            'Cartão de débito': 'cartao',
            'Transferência': 'transferencia',
            'Outro': 'outro',
            '': null
        };

        if (!['receita', 'despesa'].includes(tipo)) {
            return res.status(400).json({
                mensagem: 'Tipo de movimentação inválido.'
            });
        }

        const formaNormalizada = formasPagamento[forma_pagamento];

        if (forma_pagamento && formaNormalizada === undefined) {
            return res.status(400).json({
                mensagem: 'Forma de pagamento inválida.'
            });
        }

        const resultado = await pool.query(`
            INSERT INTO movimentacoes
                (usuario_id, tipo, descricao, valor, data, forma_pagamento)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `, [
            req.session.usuario.id,
            tipo,
            descricao,
            valor,
            data,
            formaNormalizada
        ]);

        res.status(201).json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao cadastrar movimentação.'
        });
    }
});

// EDITAR MOVIMENTAÇÃO
app.put('/api/financeiro/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { descricao, tipo, valor, data, forma_pagamento } = req.body;

        const formasPagamento = {
            'Pix': 'pix',
            'Dinheiro': 'dinheiro',
            'Cartão de crédito': 'cartao',
            'Cartão de débito': 'cartao',
            'Transferência': 'transferencia',
            'Outro': 'outro',
            '': null
        };

        if (
            !descricao ||
            !['receita', 'despesa'].includes(tipo) ||
            !(Number(valor) > 0) ||
            !data
        ) {
            return res.status(400).json({
                mensagem: 'Confira os dados da movimentação.'
            });
        }

        const formaNormalizada = formasPagamento[forma_pagamento];

        if (forma_pagamento && formaNormalizada === undefined) {
            return res.status(400).json({
                mensagem: 'Forma de pagamento inválida.'
            });
        }

        const resultado = await pool.query(`
            UPDATE movimentacoes
            SET descricao = $1,
                tipo = $2,
                valor = $3,
                data = $4,
                forma_pagamento = $5
            WHERE id = $6
            RETURNING *
        `, [
            descricao,
            tipo,
            valor,
            data,
            formaNormalizada,
            id
        ]);

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Movimentação não encontrada.'
            });
        }

        res.json(resultado.rows[0]);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao editar movimentação.'
        });
    }
});

// EXCLUIR MOVIMENTAÇÃO
app.delete('/api/financeiro/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await pool.query(
            'DELETE FROM movimentacoes WHERE id = $1 RETURNING id',
            [id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Movimentação não encontrada.'
            });
        }

        res.json({
            mensagem: 'Movimentação excluída com sucesso!'
        });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao excluir movimentação.'
        });
    }
});

// ==========================================
// TESTE DO BANCO DE DADOS
// ==========================================

app.get('/api/teste-banco', async (req, res) => {
    try {
        const resultado = await pool.query('SELECT NOW()');

        res.json({
            mensagem: 'Banco de dados conectado!',
            horario: resultado.rows[0].now
        });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao conectar com o banco.'
        });
    }
});

// ==========================================
// AUTENTICAÇÃO
// ==========================================

// LOGIN
app.post('/api/login', async (req, res) => {
    try {
        const { usuario, senha } = req.body;

        if (!usuario || !senha) {
            return res.status(400).json({
                mensagem: 'Preencha usuário e senha.'
            });
        }

        const resultado = await pool.query(
            'SELECT * FROM usuarios WHERE usuario = $1',
            [usuario]
        );

        if (resultado.rows.length === 0) {
            return res.status(401).json({
                mensagem: 'Usuário ou senha incorretos.'
            });
        }

        const usuarioEncontrado = resultado.rows[0];

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuarioEncontrado.senha_hash
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'Usuário ou senha incorretos.'
            });
        }

        // GERAR UMA NOVA SESSÃO APÓS O LOGIN
        req.session.regenerate((erro) => {
            if (erro) {
                console.error(erro);

                return res.status(500).json({
                    mensagem: 'Erro ao criar sessão.'
                });
            }

            // SALVAR OS DADOS DO USUÁRIO
            req.session.usuario = {
                id: usuarioEncontrado.id,
                nome: usuarioEncontrado.nome,
                usuario: usuarioEncontrado.usuario
            };

            // SALVAR A SESSÃO NO POSTGRESQL
            req.session.save((erroSalvar) => {
                if (erroSalvar) {
                    console.error(erroSalvar);

                    return res.status(500).json({
                        mensagem: 'Erro ao salvar sessão.'
                    });
                }

                res.json({
                    mensagem: 'Login realizado com sucesso!',
                    usuario: usuarioEncontrado.usuario
                });
            });
        });

    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            mensagem: 'Erro ao realizar login.'
        });
    }
});

// VERIFICAR SESSÃO
app.get('/api/me', (req, res) => {
    if (!req.session.usuario) {
        return res.status(401).json({
            mensagem: 'Usuário não autenticado.'
        });
    }

    res.json({
        usuario: req.session.usuario.usuario
    });
});

// LOGOUT
app.post('/api/logout', (req, res) => {
    req.session.destroy((erro) => {
        if (erro) {
            return res.status(500).json({
                mensagem: 'Erro ao encerrar sessão.'
            });
        }

        res.clearCookie('connect.sid');

        res.json({
            mensagem: 'Logout realizado com sucesso!'
        });
    });
});

// ==========================================
// INICIAR SERVIDOR
// ==========================================

if (require.main === module) {
    app.listen(PORT, () => {
        console.log('================================');
        console.log('       SISTEMA SOL LASH');
        console.log('================================');
        console.log(`Servidor: http://localhost:${PORT}`);
    });
}

module.exports = app;
