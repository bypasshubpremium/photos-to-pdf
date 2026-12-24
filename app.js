import { cappedSize, moveItem, outputSummary, pageLayout } from './layout.js'
import { writePdf } from './pdf.js'

const byId = (id) => document.getElementById(id)
const thumbSide = 240
const jpegQuality = 0.9

let photos = []
let changes = 0
let linkAddress = ''
let queue = Promise.resolve()
let saving = false

function say(text, bad = false) {
  byId('status').textContent = text
  byId('status').classList.toggle('bad', bad)
}

const chosenMode = () => document.querySelector('input[name="mode"]:checked').value
const decode = (file) => createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)

function canvasOf(size) {
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, size.width, size.height)
  context.imageSmoothingQuality = 'high'
  return { canvas, context }
}

function scaledCopy(bitmap, size) {
  const { canvas, context } = canvasOf(size)
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  return canvas
}

function previewOf(photo) {
  const layout = pageLayout(photo.width, photo.height, chosenMode())
  const scale = thumbSide / Math.max(layout.width, layout.height)
  const size = { width: Math.max(1, Math.round(layout.width * scale)), height: Math.max(1, Math.round(layout.height * scale)) }
  const { canvas, context } = canvasOf(size)
  const { x, y, width, height } = layout.image
  context.drawImage(photo.thumb, x * scale, y * scale, width * scale, height * scale)
  canvas.className = 'preview'
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', `Preview of ${photo.name}`)
  return canvas
}

function textElement(tag, className, text) {
  const element = document.createElement(tag)
  element.className = className
  element.textContent = text
  return element
}

function actionButton(label, action, index, name, disabled) {
  const button = textElement('button', '', label)
  button.type = 'button'
  button.dataset.action = action
  button.dataset.index = index
  button.disabled = disabled
  button.setAttribute('aria-label', `${label} ${name}`)
  return button
}

function row(photo, index) {
  const buttons = textElement('div', 'buttons', '')
  buttons.append(
    actionButton('Up', 'up', index, photo.name, index === 0),
    actionButton('Down', 'down', index, photo.name, index === photos.length - 1),
    actionButton('Remove', 'remove', index, photo.name, false),
  )
  const item = textElement('li', 'page', '')
  item.append(textElement('span', 'number', index + 1), previewOf(photo), textElement('span', 'name', photo.name), buttons)
  return item
}

function render() {
  byId('pages').replaceChildren(...photos.map(row))
  byId('empty').hidden = photos.length > 0
  byId('make').disabled = saving || !photos.length
}

function forgetPdf() {
  changes += 1
  if (linkAddress) URL.revokeObjectURL(linkAddress)
  linkAddress = ''
  byId('link').hidden = true
  byId('link').removeAttribute('href')
}

function setPhotos(next) {
  photos = next
  forgetPdf()
  render()
}

async function readPhoto(file) {
  const bitmap = await decode(file)
  if (!bitmap) return null
  const thumb = scaledCopy(bitmap, cappedSize(bitmap.width, bitmap.height, thumbSide))
  const photo = { file, name: file.name, width: bitmap.width, height: bitmap.height, thumb }
  bitmap.close()
  return photo
}

function addedText(added, failed) {
  if (!failed.length) return `Added ${added} ${added === 1 ? 'photo' : 'photos'}.`
  const rest = failed.length > 3 ? ` and ${failed.length - 3} more` : ''
  const [them, those] = failed.length > 1 ? ['them', 'those'] : ['it', 'it']
  return `Could not open ${failed.slice(0, 3).join(', ')}${rest}. Save ${those} as JPG or PNG and add ${them} again.`
}

async function readAll(files) {
  const read = []
  const failed = []
  for (const [index, file] of files.entries()) {
    say(`Reading photo ${index + 1} of ${files.length}…`)
    const photo = await readPhoto(file).catch(() => null)
    if (photo) read.push(photo)
    else failed.push(file.name)
  }
  setPhotos([...photos, ...read])
  say(addedText(read.length, failed), failed.length > 0)
}

function add(files) {
  const list = [...files]
  if (list.length) queue = queue.then(() => readAll(list)).catch(() => say('Those photos could not be added. Try fewer at a time.', true))
}

async function pagePicture(photo) {
  const bitmap = await decode(photo.file)
  if (!bitmap) throw new Error(photo.name)
  const size = cappedSize(bitmap.width, bitmap.height)
  const canvas = scaledCopy(bitmap, size)
  bitmap.close()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', jpegQuality))
  if (!blob) throw new Error(photo.name)
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), pixelWidth: size.width, pixelHeight: size.height }
}

async function buildPdf(list, mode) {
  const pages = []
  for (const [index, photo] of list.entries()) {
    say(`Making page ${index + 1} of ${list.length}…`)
    const picture = await pagePicture(photo)
    pages.push({ ...picture, ...pageLayout(picture.pixelWidth, picture.pixelHeight, mode) })
  }
  return new Blob(writePdf(pages), { type: 'application/pdf' })
}

function offer(blob) {
  linkAddress = URL.createObjectURL(blob)
  const link = byId('link')
  link.href = linkAddress
  link.download = 'photos.pdf'
  link.hidden = false
  link.click()
}

async function save() {
  const list = photos
  forgetPdf()
  const version = changes
  saving = true
  byId('make').disabled = true
  try {
    const blob = await buildPdf(list, chosenMode())
    if (version !== changes) return say('The pages changed while the PDF was being made. Press Save PDF again.')
    offer(blob)
    say(`Saved photos.pdf: ${outputSummary(list.length, blob.size)}.`)
  } catch {
    say('The PDF could not be made. Try fewer or smaller photos.', true)
  } finally {
    saving = false
    byId('make').disabled = !photos.length
  }
}

function focusButton(action, index) {
  const opposite = action === 'up' ? 'down' : 'up'
  const find = (name) => byId('pages').querySelector(`button[data-action="${name}"][data-index="${index}"]:enabled`)
  const target = find(action) ?? find(opposite) ?? byId('file')
  target.focus()
}

function act(action, index) {
  const { name } = photos[index]
  if (action === 'remove') {
    setPhotos(photos.filter((_, other) => other !== index))
    say(`Removed ${name}.`)
    return focusButton(action, Math.min(index, photos.length - 1))
  }
  const step = action === 'up' ? -1 : 1
  setPhotos(moveItem(photos, index, step))
  say(`${name} is now page ${index + step + 1} of ${photos.length}.`)
  focusButton(action, index + step)
}

byId('pages').addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (button) act(button.dataset.action, Number(button.dataset.index))
})
byId('file').addEventListener('change', (event) => {
  add(event.target.files)
  event.target.value = ''
})
byId('make').addEventListener('click', save)
for (const radio of document.querySelectorAll('input[name="mode"]')) radio.addEventListener('change', () => setPhotos(photos))

document.addEventListener('dragover', (event) => {
  event.preventDefault()
  byId('frame').classList.add('over')
})
document.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) byId('frame').classList.remove('over')
})
document.addEventListener('drop', (event) => {
  event.preventDefault()
  byId('frame').classList.remove('over')
  add(event.dataTransfer.files)
})
