import { Router, type Request, type Response } from 'express';

export const shipmentsRouter = Router();

const LIMA_DISTRICTS = new Set([
  'miraflores', 'san isidro', 'barranco', 'surco', 'san borja', 'la molina',
  'magdalena', 'jesús maría', 'jesus maria', 'lince', 'pueblo libre', 'san miguel',
  'lima cercado', 'surquillo', 'chorrillos', 'callao',
]);

shipmentsRouter.post('/quote', (req: Request, res: Response) => {
  const { city, district, subtotalPen, customShippingPen, estimatedDays: requestedDays } = req.body ?? {};
  const subtotal = Number(subtotalPen || 0);
  const normalizedCity = String(city || 'Lima').trim().toLowerCase();
  const normalizedDistrict = String(district || '').trim().toLowerCase();

  const isLima = normalizedCity.includes('lima') || LIMA_DISTRICTS.has(normalizedDistrict);
  const freeShippingThreshold = 150;
  const hasCustomRate =
    typeof customShippingPen === 'number' &&
    Number.isFinite(customShippingPen) &&
    customShippingPen >= 0 &&
    customShippingPen <= 500;
  const baseShipping = hasCustomRate ? customShippingPen : isLima ? 15 : 25;
  const shippingPen = subtotal >= freeShippingThreshold ? 0 : baseShipping;

  const hasCustomDays =
    typeof requestedDays === 'number' &&
    Number.isFinite(requestedDays) &&
    requestedDays >= 1 &&
    requestedDays <= 30;
  const estimatedDays = hasCustomDays ? Math.round(requestedDays) : isLima ? 1 : 3;

  const etaDate = new Date();
  etaDate.setDate(etaDate.getDate() + estimatedDays);
  const estimatedDelivery = etaDate.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  res.status(200).json({
    ok: true,
    service: 'shipments-microservice',
    zone: String(city || (isLima ? 'Lima Metropolitana & Callao' : 'Provincias del Perú')).slice(0, 80),
    courier: isLima ? 'Aromi Express Lima' : 'Olva / Shalom Prioritario',
    shippingPen,
    freeShippingThreshold,
    estimatedDelivery,
  });
});
