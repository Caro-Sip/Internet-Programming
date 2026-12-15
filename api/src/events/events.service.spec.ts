import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventsService } from './events.service.js';
import { createPrismaMock, type PrismaMock } from '../testing/prisma-mock.js';
import { anEvent, club, dara, organiser } from '../testing/fixtures.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import { UpdateEventDto } from './dto/update-event.dto.js';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('EventsService', () => {
  let service: EventsService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [EventsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(EventsService);
  });

  describe('findAll', () => {
    it('without filters: all events, soonest first', async () => {
      prisma.event.findMany.mockResolvedValue([]);
      await service.findAll();
      expect(prisma.event.findMany).toHaveBeenCalledWith({
        where: { category: undefined },
        orderBy: { startsAt: 'asc' },
      });
    });

    // TODO A3
    // it.todo( 'search looks in the title and the location, ignoring case and spaces around it',);
    it('search looks in the title and the location, ignoring case and spaces around it', async () => {
      prisma.event.findMany.mockResolvedValue([anEvent()])

      const myQuery = { search: ' GIT WORKSHOP  '};
      await service.findAll(myQuery)

      expect(prisma.event.findMany).toHaveBeenCalledWith({
        where: { 
          category: undefined,
          OR: [
            { title: { contains: 'GIT WORKSHOP', mode: 'insensitive' } },
            { location: { contains: 'GIT WORKSHOP', mode: 'insensitive' } }
          ]
        },
        orderBy: { startsAt: 'asc'}
      })
    })

    // it.todo('an empty search is no search');
    it('an empty search is no search', async () => {
      prisma.event.findMany.mockResolvedValue([]);

      const myQuery = { search: '       ' };
      await service.findAll(myQuery);

      expect(prisma.event.findMany).toHaveBeenCalledWith({
          where: { category: undefined },
          orderBy: { startsAt: 'asc'}
      })
    })
  });

  // TODO A3
  // it.todo('create sets the organiser from the logged-in user');
  it('create sets the organiser from the logged-in user', async () => {
    prisma.event.create.mockResolvedValue(anEvent());
    
    const dto: CreateEventDto = {
      title: '...',
      category: 'workshop',
      startsAt: '2026-11-04T13:30:00.000Z',
      location: '...',
      capacity: 30,
    };
    await service.create(dto,organiser)

    expect(prisma.event.create).toHaveBeenCalledWith({
      data: {
        ...dto,
        organiserId: 1
      }
    })
  })

  describe('update and remove: only the event’s own organiser', () => {
    // TODO A3
    // it.todo('the owner may update');
    it('the owner may update', async () => {
      prisma.event.findUnique.mockResolvedValue(anEvent());

      const dto: UpdateEventDto = {
        title: 'Hopes and Dreams',
      };
      await service.update(2, dto, organiser);

      expect(prisma.event.update).toHaveBeenCalledWith({
        where: { id: 2 },
        data: dto
      })

      expect(prisma.event.findUnique).toHaveBeenCalledWith({ where: { id: 2 }});
    })
    // it.todo('another organiser gets 403 and nothing is written');
    it('another organiser gets 403 and nothing is written', async () => {
      prisma.event.findUnique.mockResolvedValue(anEvent());

      const dto: UpdateEventDto = {
        title: 'Hopes and Dreams',
      };
      await expect(service.update(2, dto, club)).rejects.toThrow(
        new ForbiddenException('Only the organiser of this event can change it')
      );

      await expect(service.remove(2, club)).rejects.toThrow(
        new ForbiddenException('Only the organiser of this event can change it')
      )

      expect(prisma.event.update).not.toHaveBeenCalled();
      expect(prisma.event.delete).not.toHaveBeenCalled();
    })
    // it.todo('a missing event is 404 before any ownership check');
    it('a missing event is 404 before any ownership check', async () => {
      prisma.event.findUnique.mockResolvedValue(null);

      const dto: UpdateEventDto = {
        title: 'Hopes and Dreams',
      };
      await expect(service.update(999, dto, club)).rejects.toThrow(
        new NotFoundException('Event 999 not found')
      );

      await expect(service.remove(999,organiser)).rejects.toThrow(
        new NotFoundException('Event 999 not found')
      )
      expect(prisma.event.delete).not.toHaveBeenCalled();
    })
  });
});
