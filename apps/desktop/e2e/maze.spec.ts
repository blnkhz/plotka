import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { shots, launch } from './helpers';

test('make a maze with its solution on its own layer, change it, and fill a doodle', async () => {
  const app = await launch();
  const page = await app.firstWindow();
  await page.setViewportSize({ width: 1400, height: 860 });
  await page.locator('#root > div').waitFor();

  await page.getByRole('button', { name: 'Add maze…' }).click();
  const pad = page.getByRole('dialog', { name: 'Maze' });
  await expect(pad.getByText(/^\d[\d,]* cells$/)).toBeVisible();
  await pad.getByRole('combobox', { name: 'Shape' }).selectOption('ellipse');
  await pad.getByRole('combobox', { name: 'Cells' }).selectOption('polar');
  await pad.getByLabel('Solution (on its own layer)').check();
  if (shots) await page.screenshot({ path: join(shots, 'maze.png') });
  await pad.getByRole('button', { name: 'Add maze' }).click();
  await expect(pad).toBeHidden();

  // Two layers: the walls and the solution, each plotted (or not) on its own.
  const layers = page.locator('aside li');
  await expect(layers.filter({ has: page.getByText('Maze 1', { exact: true }) })).toHaveCount(1);
  await expect(
    layers.filter({ has: page.getByText('Maze 1 solution', { exact: true }) }),
  ).toHaveCount(1);
  await expect(page.getByLabel('Plot Maze 1 solution')).toBeChecked();
  await expect(page.getByText(/\d+ paths · draw/)).toBeVisible();

  // Change it: the same layers, now with hexagons.
  await layers.filter({ has: page.getByText('Maze 1', { exact: true }) }).click();
  await page.getByRole('button', { name: 'Edit maze…' }).click();
  await expect(pad.getByRole('combobox', { name: 'Cells' })).toHaveValue('polar');
  await pad.getByRole('combobox', { name: 'Cells' }).selectOption('hex');
  await pad.getByRole('button', { name: 'Update maze' }).click();
  await expect(layers.filter({ hasText: /Maze 1/ })).toHaveCount(2);

  // Removing the solution layer only turns the solution off.
  await page.getByRole('button', { name: 'Remove Maze 1 solution' }).click();
  await expect(
    layers.filter({ has: page.getByText('Maze 1 solution', { exact: true }) }),
  ).toHaveCount(0);
  await expect(layers.filter({ has: page.getByText('Maze 1', { exact: true }) })).toHaveCount(1);

  // A doodle's closed loop as the maze's shape.
  await page.getByRole('button', { name: 'Add doodle…' }).click();
  const canvas = page.getByTestId('doodle-canvas');
  const box = (await canvas.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx + 150, cy);
  await page.mouse.down();
  for (let i = 1; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r = 150 + 30 * Math.sin(a * 3);
    await page.mouse.move(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  await page.mouse.up();
  await page.getByRole('button', { name: 'Use drawing' }).click();
  await page.getByRole('button', { name: 'Add maze…' }).click();
  await pad.getByRole('combobox', { name: 'Shape' }).selectOption('custom');
  await expect(pad.getByRole('combobox', { name: 'Layer' })).toHaveValue(/doodle-/);
  await pad.getByRole('spinbutton', { name: 'Corridor' }).fill('4');
  await pad.getByRole('spinbutton', { name: 'Corridor' }).press('Enter');
  await expect(pad.getByText(/^\d[\d,]* cells$/)).toBeVisible();
  if (shots) await page.screenshot({ path: join(shots, 'maze-doodle.png') });
  await pad.getByRole('button', { name: 'Add maze' }).click();
  await expect(layers.filter({ has: page.getByText('Maze 2', { exact: true }) })).toHaveCount(1);

  await app.close();
});
