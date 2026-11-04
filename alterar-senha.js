
require('dotenv').config();

const bcrypt = require('bcryptjs');
const pool = require('./backend/database/connection');
const readline = require('readline');

const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function alterarSenha() {
    try {
        terminal.question('Qual usuario deseja alterar (admin/solange)? ', async (usuario) => {
            if (!['admin', 'solange'].includes(usuario)) {
                console.log('Usuario invalido.');
                terminal.close();
                await pool.end();
                return;
            }

            terminal.question('Digite a nova senha: ', async (senha) => {
                if (senha.length < 8) {
                    console.log('A senha precisa ter pelo menos 8 caracteres.');
                    terminal.close();
                    await pool.end();
                    return;
                }

                const senhaHash = await bcrypt.hash(senha, 10);

                await pool.query(
                    'UPDATE usuarios SET senha_hash = $1 WHERE usuario = $2',
                    [senhaHash, usuario]
                );

                console.log('Senha alterada com sucesso!');

                terminal.close();
                await pool.end();
            });
        });

    } catch (erro) {
        console.error('Erro:', erro);
        terminal.close();
        await pool.end();
    }
}

alterarSenha();
