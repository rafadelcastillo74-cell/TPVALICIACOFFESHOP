import type { PrinterConfig, PrintJob, VenueConfig } from '../types/tpv';
import { formatMoney } from '../types/tpv';

interface ThermalReceiptProps {
  job: PrintJob;
  venue: VenueConfig;
  printer: PrinterConfig;
  id?: string;
}

export function ThermalReceipt({ job, venue, printer, id }: ThermalReceiptProps) {
  const is58 = printer.paperWidth === '58mm';
  const widthClass = is58 ? 'w-[228px]' : 'w-[308px]';
  const fontSizeClass =
    printer.fontSize === 'sm'
      ? 'text-[10px]'
      : printer.fontSize === 'lg'
      ? 'text-[13px]'
      : 'text-[11px]';

  const taxRate = venue.defaultTaxRate || 10;
  const total = job.total ?? 0;
  const base = total / (1 + taxRate / 100);
  const tax = total - base;

  return (
    <div
      id={id}
      style={{ lineHeight: printer.lineSpacing || 1.35 }}
      className={`${widthClass} ${fontSizeClass} font-mono bg-white text-black px-3 py-4 mx-auto select-text`}
    >
      {/* Kitchen slip */}
      {job.mode === 'kitchen' ? (
        <div>
          <div className="text-center font-bold text-sm tracking-wide uppercase">
            {printer.kitchenHeader || 'COMANDA'}
          </div>
          {job.stationFilter && job.stationFilter !== 'all' && (
            <div className="text-center font-semibold uppercase text-[11px] mt-0.5">
              {job.stationFilter === 'cocina' ? 'COCINA' : 'BARRA'}
            </div>
          )}
          <div className="border-t-2 border-dashed border-black my-2" />
          <div className="flex justify-between font-bold text-[12px]">
            <span>Mesa: {job.tableLabel || '-'}</span>
            <span>{job.dateStr.split(' ').pop()}</span>
          </div>
          {job.waiterName && (
            <div className="text-[11px] mt-0.5">Camarero: {job.waiterName}</div>
          )}
          <div className="border-t border-dashed border-black my-2" />
          <div className="space-y-1.5">
            {(job.items || []).map((item, idx) => (
              <div key={idx}>
                <div className="font-bold text-[12px]">
                  {item.quantity}x {item.name}
                  {item.variantLabel ? ` (${item.variantLabel})` : ''}
                </div>
                {item.extrasLabel && (
                  <div className="pl-3 text-[10px]">+ {item.extrasLabel}</div>
                )}
                {item.notes && (
                  <div className="pl-3 font-semibold text-[10px]">Nota: {item.notes}</div>
                )}
              </div>
            ))}
          </div>
          <div className="border-t-2 border-dashed border-black mt-3 pt-1 text-center text-[10px]">
            {job.dateStr}
          </div>
        </div>
      ) : (
        <div>
          {/* Header */}
          <div className="text-center">
            {printer.showLogo && (
              <div className="font-bold text-base tracking-wide mb-0.5">
                {printer.logoText || venue.businessName.toUpperCase()}
              </div>
            )}
            {printer.headerLines
              .filter((line) => line.trim())
              .map((line, i) => (
                <div key={i} className="leading-snug">
                  {line}
                </div>
              ))}
            {printer.showCif && venue.cif && <div>CIF: {venue.cif}</div>}
            {venue.phone && <div>Tel: {venue.phone}</div>}
          </div>

          <div className="border-t border-dashed border-black my-2" />

          {/* Z-Report */}
          {job.mode === 'zreport' && job.zReport ? (
            <div className="space-y-1">
              <div className="text-center font-bold uppercase text-xs mb-1">
                Cierre de Caja Z
              </div>
              <div className="text-center mb-2">Fecha: {job.zReport.dateKey}</div>
              <div className="border-t border-dashed border-black my-1.5" />
              <div className="flex justify-between">
                <span>Tickets cobrados</span>
                <span className="tabular-nums">{job.zReport.ticketCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Devoluciones</span>
                <span className="tabular-nums">{job.zReport.refundedCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Efectivo</span>
                <span className="tabular-nums">{formatMoney(job.zReport.cashTotal, venue.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tarjeta</span>
                <span className="tabular-nums">{formatMoney(job.zReport.cardTotal, venue.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>IVA incluido</span>
                <span className="tabular-nums">{formatMoney(job.zReport.taxTotal, venue.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Ticket medio</span>
                <span className="tabular-nums">{formatMoney(job.zReport.averageTicket, venue.currency)}</span>
              </div>
              <div className="border-t-2 border-black my-2" />
              <div className="flex justify-between font-bold text-sm">
                <span>TOTAL CAJA</span>
                <span className="tabular-nums">{formatMoney(job.zReport.totalSales, venue.currency)}</span>
              </div>
              <div className="border-t border-dashed border-black my-2" />
              <div className="text-center text-[10px]">Emitido: {job.dateStr}</div>
            </div>
          ) : (
            <div>
              {/* Meta */}
              <div className="space-y-0.5 mb-2">
                {printer.showTicketNumber && job.ticketNumber ? (
                  <div className="flex justify-between">
                    <span>Ticket</span>
                    <span className="font-semibold">#{job.ticketNumber}</span>
                  </div>
                ) : null}
                {printer.showDate && (
                  <div className="flex justify-between">
                    <span>Fecha</span>
                    <span>{job.dateStr}</span>
                  </div>
                )}
                {printer.showTable && job.tableLabel && (
                  <div className="flex justify-between">
                    <span>Mesa</span>
                    <span className="font-semibold">{job.tableLabel}</span>
                  </div>
                )}
                {printer.showWaiter && job.waiterName && (
                  <div className="flex justify-between">
                    <span>Atendido por</span>
                    <span>{job.waiterName}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-black my-1.5" />

              {/* Column headings */}
              <div className="flex justify-between font-bold pb-1 border-b border-black/30 mb-1">
                <span>UD  ARTÍCULO</span>
                <span>IMPORTE</span>
              </div>

              {/* Items */}
              <div className="space-y-1">
                {(job.items || []).map((item, idx) => (
                  <div key={idx}>
                    <div className="flex justify-between gap-2 items-start">
                      <span className="flex-1 break-words">
                        {item.quantity}x {item.name}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {formatMoney(item.unitPrice * item.quantity, venue.currency)}
                      </span>
                    </div>
                    {item.variantLabel && (
                      <div className="pl-3 opacity-80">{item.variantLabel}</div>
                    )}
                    {item.extrasLabel && (
                      <div className="pl-3 opacity-80">+ {item.extrasLabel}</div>
                    )}
                    {item.notes && (
                      <div className="pl-3 italic opacity-80">Nota: {item.notes}</div>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t border-dashed border-black my-2" />

              {(job.discountAmount || 0) > 0 && (
                <div className="space-y-0.5 mb-1">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatMoney(job.subtotal || 0, venue.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Descuento</span>
                    <span className="tabular-nums">
                      -{formatMoney(job.discountAmount || 0, venue.currency)}
                    </span>
                  </div>
                </div>
              )}

              <div className="border-t-2 border-black pt-1.5 pb-1 flex justify-between font-bold text-sm">
                <span>TOTAL</span>
                <span className="tabular-nums">{formatMoney(total, venue.currency)}</span>
              </div>

              {printer.showTaxBreakdown && (
                <div className="border-t border-dashed border-black pt-1.5 mt-1 space-y-0.5 opacity-90">
                  <div className="flex justify-between">
                    <span>Base ({taxRate}% IVA)</span>
                    <span className="tabular-nums">{formatMoney(base, venue.currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cuota IVA</span>
                    <span className="tabular-nums">{formatMoney(tax, venue.currency)}</span>
                  </div>
                </div>
              )}

              {job.paymentMethod && (
                <div className="border-t border-dashed border-black pt-1.5 mt-1.5 space-y-0.5">
                  <div className="flex justify-between">
                    <span>Forma de pago</span>
                    <span className="uppercase font-semibold">{job.paymentMethod}</span>
                  </div>
                  {job.paymentMethod === 'mixto' && (
                    <>
                      <div className="flex justify-between pl-2">
                        <span>Efectivo</span>
                        <span className="tabular-nums">
                          {formatMoney(job.cashAmount || 0, venue.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between pl-2">
                        <span>Tarjeta</span>
                        <span className="tabular-nums">
                          {formatMoney(job.cardAmount || 0, venue.currency)}
                        </span>
                      </div>
                    </>
                  )}
                  {(job.cashReceived || 0) > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span>Entregado</span>
                        <span className="tabular-nums">
                          {formatMoney(job.cashReceived || 0, venue.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span>Cambio</span>
                        <span className="tabular-nums">
                          {formatMoney(job.changeDue || 0, venue.currency)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {printer.customNote.trim() && (
                <div className="mt-2 pt-1.5 border-t border-dashed border-black text-center">
                  {printer.customNote}
                </div>
              )}

              {printer.showWifi && venue.wifiName && (
                <div className="mt-2 pt-1.5 border-t border-dashed border-black text-center">
                  <div>WiFi: {venue.wifiName}</div>
                  {venue.wifiPass && <div>Clave: {venue.wifiPass}</div>}
                </div>
              )}

              <div className="mt-3 text-center space-y-0.5">
                {printer.footerLines
                  .filter((f) => f.trim())
                  .map((f, i) => (
                    <div key={i}>{f}</div>
                  ))}
              </div>

              {printer.showQr && printer.qrUrl && (
                <div className="mt-3 pt-2 border-t border-dashed border-black text-center">
                  <div className="inline-block border border-black p-1.5">
                    <div className="text-[9px] leading-tight max-w-[160px] break-all">
                      {printer.qrUrl}
                    </div>
                  </div>
                  {printer.qrLabel && (
                    <div className="text-[10px] mt-1">{printer.qrLabel}</div>
                  )}
                </div>
              )}

              {job.mode === 'test' && (
                <div className="mt-3 text-center font-bold border border-black py-1">
                  PRUEBA DE IMPRESORA OK
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
