import test from 'node:test';
import assert from 'node:assert/strict';
import { formulaAcerto, normalizarBonusAcerto } from '../src/hexatombe/bonusAcerto.mjs';
test('acerto sem alterar o dado natural',()=>{assert.equal(formulaAcerto(), '1d20');assert.equal(formulaAcerto(4),'1d20+4');assert.equal(formulaAcerto(-2),'1d20-2');});
test('valores inválidos não alteram fichas antigas',()=>{for(const n of [NaN,Infinity,1.5,10000,'4',null])assert.equal(normalizarBonusAcerto(n),0);});
