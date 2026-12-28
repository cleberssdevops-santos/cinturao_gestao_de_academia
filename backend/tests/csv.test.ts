import { describe, expect, it } from 'vitest';
import { escapeCsvValue, toCsv } from '../src/utils/csv';

describe('escapeCsvValue', () => {
  it('retorna vazio para nulo/indefinido', () => {
    expect(escapeCsvValue(null)).toBe('');
    expect(escapeCsvValue(undefined)).toBe('');
  });

  it('envolve em aspas valores com ponto e vírgula, aspas ou quebra de linha', () => {
    expect(escapeCsvValue('Silva; João')).toBe('"Silva; João"');
    expect(escapeCsvValue('D\'Ávila "Mestre"')).toBe('"D\'Ávila ""Mestre"""');
    expect(escapeCsvValue('linha1\nlinha2')).toBe('"linha1\nlinha2"');
  });

  it('neutraliza fórmulas de planilha (CSV injection)', () => {
    expect(escapeCsvValue('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvValue('+5511999999999')).toBe("'+5511999999999");
  });
});

describe('toCsv', () => {
  it('gera CSV com BOM, cabeçalho e linhas separadas por ;', () => {
    const csv = toCsv(
      ['Nome', 'Faixa'],
      [
        ['João', 'AZUL'],
        ['Maria; Silva', 'BRANCA'],
      ]
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFFNome;Faixa\r\nJoão;AZUL\r\n"Maria; Silva";BRANCA');
  });
});
