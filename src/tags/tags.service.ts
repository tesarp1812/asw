import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, EntityManager } from 'typeorm';
import { Tag } from './entities/tag.entity';

@Injectable()
export class TagsService {
  constructor(
    @InjectRepository(Tag)
    private readonly tagsRepository: Repository<Tag>,
  ) {}

  /**
   * Upserts tags by their names. Optionally accepts a transactional EntityManager.
   */
  async upsertTags(names: string[], manager?: EntityManager): Promise<Tag[]> {
    if (!names.length) {
      return [];
    }

    const normalizedNames = [
      ...new Set(names.map((name) => name.trim().toLowerCase())),
    ];
    const repo = manager ? manager.getRepository(Tag) : this.tagsRepository;

    const existing = await repo.find({
      where: normalizedNames.map((name) => ({ name })),
    });

    const existingMap = new Map(existing.map((tag) => [tag.name, tag]));
    const toCreate = normalizedNames.filter((name) => !existingMap.has(name));

    const created: Tag[] = [];
    for (const name of toCreate) {
      const tag = repo.create({ name });
      created.push(await repo.save(tag));
    }

    return [...existing, ...created];
  }
}
