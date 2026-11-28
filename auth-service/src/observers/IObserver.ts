// Observer: contrato de quem reage aos eventos (auditoria, fila...)
export interface IObserver<TEvent> {
  update(event: TEvent): Promise<void>;
}
