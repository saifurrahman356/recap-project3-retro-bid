import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1797950590950 implements MigrationInterface {
    name = 'Init1797950590950'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "bids" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "amountInCents" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "bidderId" uuid, "auctionId" uuid, CONSTRAINT "PK_7950d066d322aab3a488ac39fe5" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "auctions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "description" character varying NOT NULL, "startingPriceInCents" integer NOT NULL, "currentPriceInCents" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "endsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "sellerId" uuid, CONSTRAINT "PK_87d2b34d4829f0519a5c5570368" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "username" character varying(40) NOT NULL, "passwordHash" character varying NOT NULL, "role" text NOT NULL DEFAULT 'user', CONSTRAINT "UQ_fe0bb3f6520ee0469504521e710" UNIQUE ("username"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "users_watchlist_auctions" ("usersId" uuid NOT NULL, "auctionsId" uuid NOT NULL, CONSTRAINT "PK_ace3dacd4cf8fc24f31f9c515d3" PRIMARY KEY ("usersId", "auctionsId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_fe19c26b209ac47eeeb91c96f8" ON "users_watchlist_auctions"  ("usersId") `);
        await queryRunner.query(`CREATE INDEX "IDX_cc18eca61e33efcdb1273a7c6d" ON "users_watchlist_auctions"  ("auctionsId") `);
        await queryRunner.query(`ALTER TABLE "bids" ADD CONSTRAINT "FK_fe34abd3aeb153efaea7a03c676" FOREIGN KEY ("bidderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bids" ADD CONSTRAINT "FK_6d6b20987ed2f61e8801398f8d1" FOREIGN KEY ("auctionId") REFERENCES "auctions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "auctions" ADD CONSTRAINT "FK_7562985483a1d83d0790b19d186" FOREIGN KEY ("sellerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "users_watchlist_auctions" ADD CONSTRAINT "FK_fe19c26b209ac47eeeb91c96f86" FOREIGN KEY ("usersId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "users_watchlist_auctions" ADD CONSTRAINT "FK_cc18eca61e33efcdb1273a7c6d9" FOREIGN KEY ("auctionsId") REFERENCES "auctions"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users_watchlist_auctions" DROP CONSTRAINT "FK_cc18eca61e33efcdb1273a7c6d9"`);
        await queryRunner.query(`ALTER TABLE "users_watchlist_auctions" DROP CONSTRAINT "FK_fe19c26b209ac47eeeb91c96f86"`);
        await queryRunner.query(`ALTER TABLE "auctions" DROP CONSTRAINT "FK_7562985483a1d83d0790b19d186"`);
        await queryRunner.query(`ALTER TABLE "bids" DROP CONSTRAINT "FK_6d6b20987ed2f61e8801398f8d1"`);
        await queryRunner.query(`ALTER TABLE "bids" DROP CONSTRAINT "FK_fe34abd3aeb153efaea7a03c676"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_cc18eca61e33efcdb1273a7c6d"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_fe19c26b209ac47eeeb91c96f8"`);
        await queryRunner.query(`DROP TABLE "users_watchlist_auctions"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TABLE "auctions"`);
        await queryRunner.query(`DROP TABLE "bids"`);
    }

}
