// Travel through the same explicit menu actions as players. Wait for the
// dialog close event to restore input before the next movement or menu.
export async function visitPlace(page,view){
  await page.keyboard.press('c')
  // The C shortcut opens Settings directly. Portrait phones hide
  // the section list until the player returns to the menu.
  const back=page.locator('#menuBack')
  if(await back.isVisible())await back.click()
  await page.locator('#tab-places').click()
  const button=view?page.locator('#views').getByRole('button',{name:view,exact:true}):page.locator('#goHome')
  await button.click()
  await page.waitForFunction(()=>!sim.ui.paused)
}
