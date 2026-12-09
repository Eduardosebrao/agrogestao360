# Integração com balanças e leitores RFID (US-012)

## Situação no MVP
- ✅ **Simulador** de balança e de leitor RFID, operacional na tela *Pesagens → Nova pesagem → Simulador*, sempre identificado como **SIMULAÇÃO**. Pesagens geradas ficam com origem `simulador` no histórico.
- ✅ Camada de abstração (`src/lib/equipment/`) e cadastro de equipamentos (*Administração → Configurações*).
- ⏳ **TCP/IP e Bluetooth reais: não implementados.** Os adaptadores lançam `EquipmentNotImplementedError` em vez de simular sucesso.

## Fluxo implementado
1. Leitura do brinco RFID (simulada ou digitada) → normalização (`normalizeRfid`).
2. Localização do animal pelo RFID dentro das fazendas autorizadas.
3. Leitura da balança: leituras instáveis até estabilizar (`ScaleReading.stable`).
4. Validação (`validateScaleReading`): peso estável e dentro da faixa configurada da empresa.
5. Registro via RPC `register_weighing` (valida permissão e faixa no banco; idempotente por `client_request_id`).
6. Atualização do último peso do animal e do histórico.

## Interfaces
```ts
interface ScaleAdapter {
  readonly config: EquipmentConfig; readonly isSimulator: boolean;
  connect(): Promise<void>; disconnect(): Promise<void>;
  onReading(cb: (r: ScaleReading) => void): () => void;
  readStable(): Promise<ScaleReading>;
}
interface RfidReaderAdapter { /* connect, disconnect, onTag, readTag */ }
```
Novos fabricantes são adicionados em `registry.ts` sem alterar telas nem regras de pesagem.

## O que é preciso para a integração real
1. **Definir fabricante e modelo** das balanças e bastões/leitores usados em campo (ex.: indicadores de pesagem com saída serial/TCP, bastões RFID Bluetooth).
2. **Protocolo**: formato das mensagens (ASCII contínuo, comando/resposta, marcador de estabilidade), porta/baud rate, perfil Bluetooth (SPP clássico ou BLE GATT).
3. **Onde rodar o adaptador**: navegadores não abrem sockets TCP e Web Bluetooth só funciona com BLE em alguns navegadores. Recomendação: implementar no **app mobile** (segunda entrega) ou num pequeno serviço local ("ponte") na fazenda que publica as leituras para o app.
4. Equipamento físico para testes de bancada.
