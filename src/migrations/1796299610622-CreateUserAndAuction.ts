import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateUserAndAuction1796299610622 implements MigrationInterface {
    name = 'CreateUserAndAuction1796299610622'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "auctions" ("id" varchar PRIMARY KEY NOT NULL, "title" varchar NOT NULL, "description" varchar NOT NULL, "startingPriceInCents" integer NOT NULL, "createdAt" datetime NOT NULL DEFAULT (datetime('now')), "updatedAt" datetime NOT NULL DEFAULT (datetime('now')), "endsAt" datetime NOT NULL, "userId" varchar)`);
        await queryRunner.query(`CREATE TABLE "users" ("id" varchar PRIMARY KEY NOT NULL, "username" varchar(40) NOT NULL, "passwordHash" varchar NOT NULL, "role" text NOT NULL DEFAULT ('member'), CONSTRAINT "UQ_fe0bb3f6520ee0469504521e710" UNIQUE ("username"))`);
        await queryRunner.query(`CREATE TABLE "temporary_auctions" ("id" varchar PRIMARY KEY NOT NULL, "title" varchar NOT NULL, "description" varchar NOT NULL, "startingPriceInCents" integer NOT NULL, "createdAt" datetime NOT NULL DEFAULT (datetime('now')), "updatedAt" datetime NOT NULL DEFAULT (datetime('now')), "endsAt" datetime NOT NULL, "userId" varchar, CONSTRAINT "FK_16dc675bdc61af03510d2b10bab" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_auctions"("id", "title", "description", "startingPriceInCents", "createdAt", "updatedAt", "endsAt", "userId") SELECT "id", "title", "description", "startingPriceInCents", "createdAt", "updatedAt", "endsAt", "userId" FROM "auctions"`);
        await queryRunner.query(`DROP TABLE "auctions"`);
        await queryRunner.query(`ALTER TABLE "temporary_auctions" RENAME TO "auctions"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "auctions" RENAME TO "temporary_auctions"`);
        await queryRunner.query(`CREATE TABLE "auctions" ("id" varchar PRIMARY KEY NOT NULL, "title" varchar NOT NULL, "description" varchar NOT NULL, "startingPriceInCents" integer NOT NULL, "createdAt" datetime NOT NULL DEFAULT (datetime('now')), "updatedAt" datetime NOT NULL DEFAULT (datetime('now')), "endsAt" datetime NOT NULL, "userId" varchar)`);
        await queryRunner.query(`INSERT INTO "auctions"("id", "title", "description", "startingPriceInCents", "createdAt", "updatedAt", "endsAt", "userId") SELECT "id", "title", "description", "startingPriceInCents", "createdAt", "updatedAt", "endsAt", "userId" FROM "temporary_auctions"`);
        await queryRunner.query(`DROP TABLE "temporary_auctions"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TABLE "auctions"`);
    }

}
