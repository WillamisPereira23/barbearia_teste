import { desenvolvedor } from '../data/barbearia';
export const Rodape = ({ nome }:{ nome:string }) => <footer className="mt-20 border-t border-ambar/20 py-6 flex flex-wrap justify-between gap-3 text-sm text-marfim/60">
  <p>© {new Date().getFullYear()} {nome}. Todos os direitos reservados.</p>
  <a className="underline hover:text-ambar" href={desenvolvedor.link} target="_blank" rel="noreferrer">Fale com o desenvolvedor</a>
</footer>;
