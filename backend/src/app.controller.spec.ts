import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';

describe('AppModule', () => {
  it('compiles the application dependency graph', async () => {
    const app = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    expect(app).toBeDefined();
    await app.close();
  });
});
