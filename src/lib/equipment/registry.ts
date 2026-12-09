import { EquipmentNotImplementedError, type EquipmentConfig, type RfidReaderAdapter, type ScaleAdapter } from "./types";
import { SimulatedRfidReader, SimulatedScale } from "./simulator";

/**
 * Fábrica de adaptadores. Novos fabricantes/protocolos são adicionados aqui
 * sem impacto na interface ou nas regras de negócio de pesagem.
 */
export function createScaleAdapter(config: EquipmentConfig, opts: { simulatedTarget?: () => number } = {}): ScaleAdapter {
  switch (config.connectionType) {
    case "simulador":
      return new SimulatedScale(config, opts.simulatedTarget ?? (() => 400));
    case "tcp_ip":
      throw new EquipmentNotImplementedError("TCP/IP");
    case "bluetooth":
      throw new EquipmentNotImplementedError("Bluetooth");
    default:
      throw new EquipmentNotImplementedError(config.connectionType);
  }
}

export function createRfidAdapter(config: EquipmentConfig, opts: { simulatedTags?: () => string } = {}): RfidReaderAdapter {
  switch (config.connectionType) {
    case "simulador":
      return new SimulatedRfidReader(config, opts.simulatedTags ?? (() => "982000000000000"));
    case "tcp_ip":
      throw new EquipmentNotImplementedError("TCP/IP");
    case "bluetooth":
      throw new EquipmentNotImplementedError("Bluetooth");
    default:
      throw new EquipmentNotImplementedError(config.connectionType);
  }
}
