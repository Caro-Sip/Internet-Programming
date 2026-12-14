import { Test } from '@nestjs/testing';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { BookingsService } from './bookings.service.js';
import { createPrismaMock, type PrismaMock } from '../testing/prisma-mock.js';
import { aBooking, anEvent, dara } from '../testing/fixtures.js';
import { Prisma } from '../generated/prisma/client.js';
import { AuthUser } from '../auth/auth-user.js';

// Unit tests: the real BookingsService with a fake PrismaService.
// They run in milliseconds and need no database.
describe('BookingsService', () => {
  let service: BookingsService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    // The same dependency injection as the app, but PrismaService is replaced
    const moduleRef = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(BookingsService);
  });

  describe('create', () => {
    // A finished example: arrange (what the fake database returns), act (call the
    // service), assert (what the service asked the database to do)
    it('adds the seats only if they still fit, then saves the booking for the logged-in user', async () => {
      prisma.event.findUnique.mockResolvedValue(
        anEvent({ capacity: 30, booked: 27 }),
      );
      prisma.event.updateMany.mockResolvedValue({ count: 1 });
      prisma.booking.create.mockResolvedValue(aBooking());

      await service.create(2, { seats: 2 }, dara);

      expect(prisma.event.updateMany).toHaveBeenCalledWith({
        where: { id: 2, booked: { lte: 28 } }, // 30 - 2
        data: { booked: { increment: 2 } },
      });
      expect(prisma.booking.create).toHaveBeenCalledWith({
        data: { seats: 2, eventId: 2, userId: dara.id },
      });
    });

    // A second example: an error, and a check that nothing was written
    it('404 when the event does not exist, without writing anything', async () => {
      prisma.event.findUnique.mockResolvedValue(null);
      await expect(service.create(99, { seats: 1 }, dara)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.event.updateMany).not.toHaveBeenCalled();
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    // TODO A1: write these tests (replace it.todo with it)
    // it.todo('409 with the number of seats left when the update changed no row')
    it('409 with the number of seats left when the update changed no row', async () =>{
      // the preparation
      prisma.event.findUnique.mockResolvedValue(
        anEvent({ capacity:30, booked: 29 }),
      );
      prisma.event.updateMany.mockResolvedValue({count:0});
      prisma.booking.create.mockResolvedValue(aBooking());

      // the act and assert
      await expect(service.create(2, {seats: 2}, dara)).rejects.toThrow(
        new ConflictException('Only 1 seat(s) left'),
      )
    });

    // it.todo('never says a negative number of seats is left');
    it('never says a negative number of seats is left', async () => {
      prisma.event.findUnique.mockResolvedValue(
        anEvent({capacity: 20, booked: 21}),
      );
      prisma.event.updateMany.mockResolvedValue({count:0});

      await expect(service.create(2, {seats: 2}, dara)).rejects.toThrow(
        new ConflictException('Only 0 seat(s) left'),
      );
    });

    // it.todo('turns the unique constraint error (P2002) into 409 "already booked"');
    it('turns the unique constraint error (P2002) into 409 "already booked"', async() => {
      prisma.event.findUnique.mockResolvedValue(anEvent())
      prisma.event.updateMany.mockResolvedValue({count:1})
      prisma.booking.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed',
          {
            code: 'P2002',
            clientVersion: 'test',
          },
        )
      );

      await expect(service.create(2, {seats:2}, dara)).rejects.toThrow(
        new ConflictException('Already Booked'),
      );
    });

    // it.todo('lets other database errors through unchanged (they become a 500)');
    it('lets other database errors through unchanged (they become a 500)', async () => {
      prisma.event.findUnique.mockRejectedValue(new Error('Database error'));

      await expect(service.create(2, {seats: 2}, dara)).rejects.toThrow(
        new Error('Database error'),
      );
    })
  });

  describe('findOne and remove', () => {
    // TODO A2
    // it.todo('returns my own booking');
    it('returns my own booking', async () => {
      const mine = aBooking({id: 3, userId: dara.id})
      prisma.booking.findUnique.mockResolvedValue(mine);
      
      const result = await service.findOne(7, dara)
      
      expect(result).toEqual(mine);
      expect(prisma.booking.findUnique).toHaveBeenCalledWith({where:{id: 7}});
    })
    // it.todo('403 for someone else’s booking, 404 for a missing one');
    it('403 for someone else\'s booking, 404 for a missing one', async () => {
      prisma.booking.findUnique.mockImplementation(async ({where}) => {
        if (where.id === 1) return aBooking({id: 1, userId:999});
        return null;
      })

      await expect(service.findOne(1,dara)).rejects.toThrow(
        new ForbiddenException('This is not your booking'),
      );
      await expect(service.findOne(2,dara)).rejects.toThrow(
        new NotFoundException('Booking 2 not found')
      );
    })
    // it.todo( 'remove deletes the booking and gives the seats back, in one transaction',);
    it('remove deletes the booking and gives the seats back, in one transaction', async () => {
      const myBooking = aBooking({ eventId: 2, seats: 3, userId: dara.id});
      prisma.booking.findUnique.mockResolvedValue(myBooking);

      await service.remove(1,dara);
      expect(prisma.booking.delete).toHaveBeenCalledWith({where: {id:1}});

      expect(prisma.event.update).toHaveBeenCalledWith({
        where: { id: 2 },
        data: { booked: { decrement: 3 } },
      });
      
      expect(prisma.$transaction).toHaveBeenCalled();
    })
  });
});
