# Especificación · Cancha Total F5

Reconstruida a partir del sistema entregado por el proveedor, que no dejó documentación.
El código dice lo que el sistema **hace**; este documento dice lo que el sistema **debe hacer**.
Desde acá, este documento es la fuente de verdad: las pruebas responden a él, nunca al código.

## Cómo leer las fuentes

| Fuente | Qué significa |
|---|---|
| **administradora** | Lo dijo el negocio. Manda sobre el código sin excepción. |
| **sistema entregado** | La administradora no se pronunció; se toma el comportamiento actual como correcto. |

Donde las dos fuentes hablan del mismo punto, la administradora gana y el código queda en falta.
Esos choques están listados al final, en «Puntos en conflicto».

---

## 1. Bloques y horario

- **E1.** Se alquila por bloques de una hora, todos los días del año, en cualquiera de las dos
  canchas. El primer bloque empieza a las **8:00** y el último a las **21:00** — 14 bloques por
  cancha por día. · *administradora*
- **E2.** Una hora fuera de 8..21 no es un bloque válido y la reserva se rechaza. · *administradora*

## 2. Datos de una reserva

- **E3.** Una reserva lleva cancha, fecha, hora, nombre del cliente y teléfono. · *administradora*
- **E4.** La cancha es 1 o 2; cualquier otro valor se rechaza. · *administradora*
- **E5.** El nombre del cliente es obligatorio. · *administradora*
- **E6.** El **teléfono es obligatorio** y son **exactamente 8 dígitos**. Es lo que identifica al
  cliente para reconocerlo como frecuente, así que sin teléfono válido no hay reserva. · *administradora*
- **E7.** La fecha se recibe en formato `AAAA-MM-DD`. · *sistema entregado*
- **E8.** Una reserva no se puede editar después de creada: solo se crea o se cancela. · *sistema entregado*

## 3. Ocupación de un bloque

- **E9.** Un bloque ya vendido no se vuelve a vender: si existe una reserva **activa** para esa
  cancha, esa fecha y esa hora, la nueva reserva se rechaza. · *administradora*
- **E10.** Cancelar libera el bloque: después de una cancelación, esa misma cancha/fecha/hora
  vuelve a estar disponible y se puede vender de nuevo. · *administradora*
- **E11.** La misma cancha/fecha/hora puede tener varias reservas canceladas en el historial;
  lo que no puede haber es más de una activa. · *administradora, consecuencia de E9 y E10*

## 4. Tarifas

- **E12.** El bloque **diurno** cuesta **₡15.000**. · *administradora*
- **E13.** El bloque **con luz** cuesta **₡20.000**, y la luz se enciende a las **17:00**: el
  bloque de las 17:00 ya se cobra con luz. La tarifa alta rige entonces de **17:00 a 21:00** y
  la diurna de **8:00 a 16:00**. · *administradora*
- **E14.** El precio se calcula en el momento de crear la reserva y se guarda con ella; cambios
  de tarifa posteriores no alteran las reservas ya hechas. · *sistema entregado*
- **E15.** El precio se guarda **ya descontado** cuando aplica el descuento de frecuente. · *sistema entregado*

## 5. Cliente frecuente

- **E16.** Es cliente frecuente quien llega a **cuatro o más reservas en el mismo mes calendario**,
  **contando la que está haciendo**. · *administradora*
- **E17.** El cliente se identifica por su **teléfono**. · *administradora*
- **E18.** Las reservas **canceladas no cuentan** para ese conteo: frecuente es el que juega, no
  el que aparta. · *administradora*
- **E19.** El frecuente recibe **10% de descuento** sobre la tarifa del bloque. · *administradora*
- **E20.** El mes se determina por la fecha del partido (`AAAA-MM`), no por la fecha en que se
  hizo la reserva. · *sistema entregado*

## 6. Cancelación

- **E21.** Se puede cancelar hasta **24 horas antes de la hora de inicio del partido**. El plazo
  se mide contra el instante del partido —fecha **y** hora—, no contra el día. · *administradora*
- **E22.** Con **menos de 24 horas** de anticipación no hay cancelación y se cobra completo. Si el
  partido es mañana a las 8:00 y ya son las 23:00 de hoy, no hay marcha atrás. · *administradora*
- **E23.** Un partido que ya pasó no se puede cancelar. · *administradora, consecuencia de E21*
- **E24.** Cancelar una reserva que ya estaba cancelada no cambia nada y avisa del error. · *sistema entregado*
- **E25.** Cancelar una reserva que no existe avisa del error. · *sistema entregado*
- **E26.** Cancelar no borra la fila: la reserva pasa a estado `cancelada` y queda en el historial. · *sistema entregado*

## 7. Lo que se ve en pantalla

- **E27.** Para cada día se ve, por cancha, qué bloques están libres y cuáles ocupados, en los 14
  bloques de 8:00 a 21:00. · *administradora*
- **E28.** Para cada día se ve la lista de reservas con lo que se cobró en cada una. · *administradora*
- **E29.** Las reservas canceladas aparecen en la lista del día, marcadas como canceladas, y no
  cuentan como ocupación. · *sistema entregado*
- **E30.** La tabla de disponibilidad muestra la tarifa del bloque sin descuento: el descuento
  depende del cliente y ahí todavía no se sabe quién reserva. · *sistema entregado*
- **E31.** El «precio estimado» del formulario de reserva muestra la tarifa del bloque sin el
  descuento de frecuente; el monto definitivo se ve en la confirmación. · *sistema entregado*
- **E32.** Los errores de validación se muestran en una lista y la reserva no se guarda. · *sistema entregado*
- **E33.** Si un día no tiene reservas, la lista lo dice explícitamente en vez de mostrarse vacía. · *sistema entregado*
- **E34.** Todas las respuestas son páginas HTML con código 200, también las de error. · *sistema entregado*

## 8. Código presente pero inactivo

No se prueba, porque no describe comportamiento del sistema. Queda anotado para que nadie lo
confunda con una regla vigente:

- La función de feriados (`esFeriado`) no la llama nadie: **no hay ninguna regla de feriados**.
- Los precios de temporada alta están comentados: **no hay tarifa de temporada alta**; el dueño
  canceló ese plan.

## 9. Lo que el sistema no hace

Anotado para que conste que es ausencia conocida, no defecto pendiente. No se prueba.

- No hay control de acceso: cualquiera con el enlace crea o cancela reservas. · *sistema entregado*
- No se puede editar ni reprogramar una reserva. · *sistema entregado*
- No se valida que la fecha sea futura: se puede registrar una reserva en una fecha pasada. · *sistema entregado*
- No hay registro de quién hizo o canceló cada operación. · *sistema entregado*
- No hay cobro ni señal: el sistema anota el monto, no lo procesa. · *sistema entregado*

---

## Puntos en conflicto

Donde la administradora describió algo que el sistema entregado hace distinto. En los cuatro
casos manda la administradora, y la diferencia es un hallazgo de comportamiento.

| Regla | Administradora | Sistema entregado | Manda | Hallazgo |
|---|---|---|---|---|
| Hora en que empieza la tarifa con luz (E13) | 17:00 | 18:00 | administradora | H1 |
| Teléfono obligatorio (E6) | Obligatorio | Se acepta vacío | administradora | H2 |
| Formato del teléfono (E6) | 8 dígitos | Se acepta cualquier texto | administradora | H3 |
| Canceladas en el conteo de frecuente (E18) | No cuentan | Cuentan | administradora | H4 |
| Plazo de cancelación (E21, E22) | 24 h antes de la **hora** del partido | Compara solo la **fecha** | administradora | H5 |
