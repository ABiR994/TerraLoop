import { Router, type Request, type Response } from 'express';
import { db } from '../../config/db.ts';
import { requireRole } from '../../middleware/auth.ts';
import { Payment } from '../payment/payment.model.ts';
import { RecyclingRecord } from '../recycling/recycling.model.ts';
import { CollectionRequest } from '../request/request.model.ts';

export const analyticsRouter = Router();

// Customer dashboard overview (own records only via MongoDB aggregation)
analyticsRouter.get('/customer', requireRole('CUSTOMER'), async (_req: Request, res: Response) => {
  const userId = res.locals.authUser!.userId;

  const [statusCounts, weightTotals, paidTotals, recentRequests] = await Promise.all([
    CollectionRequest.aggregate<{ _id: string; count: number }>([
      { $match: { customerId: userId } },
      { $group: { _id: '$requestStatus', count: { $sum: 1 } } },
    ]),
    CollectionRequest.aggregate<{ totalWasteKg: number }>([
      { $match: { customerId: userId } },
      { $unwind: '$items' },
      {
        $group: {
          _id: null,
          totalWasteKg: { $sum: { $ifNull: ['$items.actualWeightKg', 0] } },
        },
      },
    ]),
    Payment.aggregate<{ totalPaid: number }>([
      { $match: { customerId: userId, status: 'PAID' } },
      { $group: { _id: null, totalPaid: { $sum: '$amount' } } },
    ]),
    CollectionRequest.find({ customerId: userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const byStatus: Record<string, number> = {};
  let totalRequests = 0;
  for (const row of statusCounts) {
    byStatus[row._id] = row.count;
    totalRequests += row.count;
  }

  res.json({
    data: {
      summary: {
        totalRequests,
        pendingRequests: byStatus.REQUESTED ?? 0,
        scheduledPickups: byStatus.SCHEDULED ?? 0,
        completedCollections: byStatus.COMPLETED ?? 0,
        totalWasteCollectedKg: Math.round((weightTotals[0]?.totalWasteKg ?? 0) * 100) / 100,
        totalAmountPaid: Math.round((paidTotals[0]?.totalPaid ?? 0) * 100) / 100,
      },
      statusDistribution: statusCounts.map((r) => ({ status: r._id, count: r.count })),
      recentRequests,
    },
  });
});

// Operator dashboard overview (assigned records only)
analyticsRouter.get('/operator', requireRole('OPERATOR'), async (_req: Request, res: Response) => {
  const operatorId = res.locals.authUser!.userId;

  const [statusCounts, categoryDistribution, weightTotals, recentAssigned] = await Promise.all([
    CollectionRequest.aggregate<{ _id: string; count: number }>([
      { $match: { assignedOperatorId: operatorId } },
      { $group: { _id: '$requestStatus', count: { $sum: 1 } } },
    ]),
    CollectionRequest.aggregate<{ category: string; weightKg: number }>([
      { $match: { assignedOperatorId: operatorId } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.categoryName',
          weightKg: {
            $sum: {
              $ifNull: ['$items.actualWeightKg', '$items.estimatedWeightKg'],
            },
          },
        },
      },
      { $sort: { weightKg: -1 } },
      { $project: { _id: 0, category: '$_id', weightKg: { $round: ['$weightKg', 2] } } },
    ]),
    CollectionRequest.aggregate<{ totalCollectedKg: number }>([
      { $match: { assignedOperatorId: operatorId } },
      { $unwind: '$items' },
      {
        $group: {
          _id: null,
          totalCollectedKg: { $sum: { $ifNull: ['$items.actualWeightKg', 0] } },
        },
      },
    ]),
    CollectionRequest.find({ assignedOperatorId: operatorId })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const byStatus: Record<string, number> = {};
  let totalAssigned = 0;
  for (const row of statusCounts) {
    byStatus[row._id] = row.count;
    totalAssigned += row.count;
  }

  res.json({
    data: {
      summary: {
        totalAssigned,
        newAssigned: byStatus.APPROVED ?? 0,
        scheduledPickups: byStatus.SCHEDULED ?? 0,
        collectedRequests: (byStatus.COLLECTED ?? 0) + (byStatus.AWAITING_PAYMENT ?? 0),
        completedRequests: byStatus.COMPLETED ?? 0,
        totalCollectedWeightKg: Math.round((weightTotals[0]?.totalCollectedKg ?? 0) * 100) / 100,
      },
      statusDistribution: statusCounts.map((r) => ({ status: r._id, count: r.count })),
      categoryDistribution,
      recentAssigned,
    },
  });
});

// Admin dashboard overview (Challenge 3 full MongoDB aggregation suite!)
analyticsRouter.get('/admin', requireRole('ADMIN'), async (_req: Request, res: Response) => {
  const users = db.collection('user');

  const [
    totalCustomers,
    totalOperators,
    statusCounts,
    wasteByCategory,
    recyclingTotals,
    monthlyRequests,
    monthlyRevenue,
    areaStats,
    centerPerformance,
    revenueTotal,
    totalCollectedRow,
  ] = await Promise.all([
    users.countDocuments({ role: 'CUSTOMER' }),
    users.countDocuments({ role: 'OPERATOR' }),
    CollectionRequest.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$requestStatus', count: { $sum: 1 } } },
    ]),
    CollectionRequest.aggregate<{ category: string; weightKg: number }>([
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.categoryName',
          weightKg: { $sum: { $ifNull: ['$items.actualWeightKg', 0] } },
        },
      },
      { $sort: { weightKg: -1 } },
      { $project: { _id: 0, category: '$_id', weightKg: { $round: ['$weightKg', 2] } } },
    ]),
    RecyclingRecord.aggregate<{ recyclableKg: number; nonRecyclableKg: number }>([
      {
        $group: {
          _id: null,
          recyclableKg: { $sum: '$recyclableWeightKg' },
          nonRecyclableKg: { $sum: '$nonRecyclableWeightKg' },
        },
      },
    ]),
    CollectionRequest.aggregate<{ month: string; requests: number; collectedKg: number }>([
      {
        $project: {
          month: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          weight: {
            $sum: {
              $map: {
                input: '$items',
                as: 'item',
                in: { $ifNull: ['$$item.actualWeightKg', 0] },
              },
            },
          },
        },
      },
      {
        $group: {
          _id: '$month',
          requests: { $sum: 1 },
          collectedKg: { $sum: '$weight' },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          month: '$_id',
          requests: 1,
          collectedKg: { $round: ['$collectedKg', 2] },
        },
      },
    ]),
    Payment.aggregate<{ month: string; revenue: number }>([
      { $match: { status: 'PAID' } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: { $ifNull: ['$paidAt', '$createdAt'] } } },
          revenue: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: '$_id', revenue: { $round: ['$revenue', 2] } } },
    ]),
    CollectionRequest.aggregate<{ area: string; requests: number; weightKg: number }>([
      {
        $project: {
          areaName: 1,
          weight: {
            $sum: {
              $map: {
                input: '$items',
                as: 'item',
                in: { $ifNull: ['$$item.actualWeightKg', 0] },
              },
            },
          },
        },
      },
      {
        $group: {
          _id: '$areaName',
          requests: { $sum: 1 },
          weightKg: { $sum: '$weight' },
        },
      },
      { $sort: { requests: -1 } },
      {
        $project: {
          _id: 0,
          area: '$_id',
          requests: 1,
          weightKg: { $round: ['$weightKg', 2] },
        },
      },
    ]),
    RecyclingRecord.aggregate<{
      center: string;
      recyclableKg: number;
      nonRecyclableKg: number;
      records: number;
    }>([
      {
        $group: {
          _id: { $ifNull: ['$recyclingCenterName', 'Unassigned Center'] },
          recyclableKg: { $sum: '$recyclableWeightKg' },
          nonRecyclableKg: { $sum: '$nonRecyclableWeightKg' },
          records: { $sum: 1 },
        },
      },
      { $sort: { recyclableKg: -1 } },
      {
        $project: {
          _id: 0,
          center: '$_id',
          recyclableKg: { $round: ['$recyclableKg', 2] },
          nonRecyclableKg: { $round: ['$nonRecyclableKg', 2] },
          records: 1,
        },
      },
    ]),
    Payment.aggregate<{ totalRevenue: number }>([
      { $match: { status: 'PAID' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' } } },
    ]),
    CollectionRequest.aggregate<{ totalCollectedKg: number }>([
      { $unwind: '$items' },
      {
        $group: {
          _id: null,
          totalCollectedKg: { $sum: { $ifNull: ['$items.actualWeightKg', 0] } },
        },
      },
    ]),
  ]);

  const byStatus: Record<string, number> = {};
  let totalRequests = 0;
  for (const row of statusCounts) {
    byStatus[row._id] = row.count;
    totalRequests += row.count;
  }

  const recyclableKg = Math.round((recyclingTotals[0]?.recyclableKg ?? 0) * 100) / 100;
  const nonRecyclableKg = Math.round((recyclingTotals[0]?.nonRecyclableKg ?? 0) * 100) / 100;

  res.json({
    data: {
      summary: {
        totalCustomers,
        totalOperators,
        totalRequests,
        pendingRequests: byStatus.REQUESTED ?? 0,
        scheduledPickups: byStatus.SCHEDULED ?? 0,
        completedRequests: byStatus.COMPLETED ?? 0,
        totalWasteCollectedKg: Math.round((totalCollectedRow[0]?.totalCollectedKg ?? 0) * 100) / 100,
        totalRecycledWasteKg: recyclableKg,
        totalRevenue: Math.round((revenueTotal[0]?.totalRevenue ?? 0) * 100) / 100,
      },
      monthlyRequests,
      monthlyRevenue,
      wasteByCategory,
      recycledVsNonRecycled: [
        { name: 'Recyclable', value: recyclableKg },
        { name: 'Non-Recyclable', value: nonRecyclableKg },
      ],
      statusDistribution: statusCounts.map((r) => ({ status: r._id, count: r.count })),
      areaStats,
      centerPerformance,
    },
  });
});
