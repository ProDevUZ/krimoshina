import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ImagePlus, X } from 'lucide-react'
import { variantCover } from '../variantCover'
import type { Category, Product } from '../types'
import { categoryLabel } from './english'
import { type Controls, request, SelectField, Spinner } from './ui'

type Photo = { src: string; file?: File }

function PhotoInput({ photos, change }: { photos: Photo[]; change: (photos: Photo[]) => void }) {
  const [error, setError] = useState('')
  const urls = useRef(new Set<string>())
  useEffect(() => {
    const active = urls.current
    return () => active.forEach((url) => URL.revokeObjectURL(url))
  }, [])
  function add(files: File[]) {
    setError('')
    if (photos.length + files.length > 6) return setError('Add up to 6 images.')
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          !file.size ||
          file.size > 5 * 1024 * 1024,
      )
    ) {
      return setError('Choose JPG, PNG or WebP files up to 5 MB each.')
    }
    change([
      ...photos,
      ...files.map((file) => {
        const src = URL.createObjectURL(file)
        urls.current.add(src)
        return { file, src }
      }),
    ])
  }
  function remove(photo: Photo) {
    setError('')
    if (photo.file) {
      URL.revokeObjectURL(photo.src)
      urls.current.delete(photo.src)
    }
    change(photos.filter((item) => item !== photo))
  }
  return (
    <section className="adm-panel">
      <h2>
        Product images <span>{photos.length}/6</span>
      </h2>
      <div className="adm-photos">
        {photos.map((photo, index) => (
          <div key={photo.src + ':' + index} className="adm-photo">
            <button
              type="button"
              className="adm-cover"
              aria-pressed={index === 0}
              aria-label={'Set image ' + (index + 1) + ' as cover'}
              onClick={() => {
                if (index) change([photo, ...photos.filter((item) => item !== photo)])
              }}
            >
              <img src={photo.src} alt="" />
              {index === 0 && <span>Cover</span>}
            </button>
            <button
              type="button"
              className="adm-photo-delete"
              aria-label={'Remove image ' + (index + 1)}
              onClick={() => remove(photo)}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      {photos.length < 6 && (
        <label className="adm-upload">
          <ImagePlus size={18} />
          Add image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(event) => {
              add(Array.from(event.target.files ?? []))
              event.target.value = ''
            }}
          />
        </label>
      )}
      <p className="adm-sub">
        JPG, PNG or WebP up to 5 MB each.
        <br />
        Select an image to make it the cover.
      </p>
      {error && (
        <p role="alert" className="adm-problem">
          {error}
        </p>
      )}
    </section>
  )
}

export function ProductEditor({
  categories,
  product,
  onSave,
  controls,
}: {
  categories: Category[]
  product?: Product
  onSave: (product: Product) => void
  controls: Controls
}) {
  const { busy, run, dirty } = controls
  const [photos, setPhotos] = useState<Photo[]>(() => product?.images.map((src) => ({ src })) ?? [])
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || '')
  const [optionText, setOptionText] = useState(product?.options.join(', ') ?? '')
  const options = optionText.split(',').map((name) => name.trim()).filter(Boolean)
  const [covers, setCovers] = useState(() =>
    new Map(product?.options.map((name) => [name, variantCover(product, name)])),
  )
  const uploaded = useRef(new WeakMap<File, string>())

  async function uploadImages() {
    const images: string[] = []
    for (const { src, file } of photos) {
      if (!file) {
        images.push(src)
        continue
      }
      let path = uploaded.current.get(file)
      if (!path) {
        const { url } = await request<{ url: string }>('images', 'POST', file)
        uploaded.current.set(file, url)
        path = url
      }
      images.push(path)
    }
    if (new Set(images).size !== images.length)
      throw new Error('Remove duplicate images before saving.')
    return images
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) || '').trim()
    run(
      async () => {
        if (!read('name') || !read('artist')) throw new Error('Enter the artist and product name.')
        if (options.length > 50 || options.some((option) => option.length > 100)) {
          throw new Error('Enter up to 50 options of 100 characters each.')
        }
        if (new Set(options).size !== options.length) throw new Error('Each option needs a unique name.')
        if (!photos.length) throw new Error('Add at least one product image.')
        const optionCoverIndexes: Record<string, number> = Object.create(null)
        for (const option of options) {
          const index = photos.findIndex((photo) => photo.src === covers.get(option))
          if (index >= 0) optionCoverIndexes[option] = index
        }
        const details = {
          ...product,
          artist: read('artist'),
          name: read('name'),
          categoryId,
          price: Number(read('price')),
          stock: read('stock') ? Number(read('stock')) : null,
          expectedStock: product?.stock ?? null,
          edition: read('edition'),
          releaseDate: read('releaseDate'),
          description: read('description'),
          options,
          optionCoverIndexes,
          visible: form.has('visible'),
          available: form.has('available'),
          images: await uploadImages(),
        }
        const path = product ? 'products/' + encodeURIComponent(product.id) : 'products'
        const saved = await request<Product>(path, product ? 'PUT' : 'POST', details)
        dirty(false)
        onSave(saved)
      },
      product ? 'Product saved.' : 'Product added.',
    )
  }

  return (
    <form onSubmit={submit} onChange={() => dirty(true)}>
      <fieldset disabled={busy} className="adm-columns">
        <section className="adm-panel adm-fields">
          <label>
            Artist or brand
            <input name="artist" maxLength={80} required defaultValue={product?.artist} />
          </label>
          <label>
            Product name
            <input name="name" maxLength={150} required defaultValue={product?.name} />
          </label>
          <div className="adm-pair">
            <label>
              Category
              <SelectField label="Category" value={categoryId} onChange={setCategoryId}>
                {categories.map((category) => (
                  <option value={category.id} key={category.id}>
                    {categoryLabel(category.name)}
                  </option>
                ))}
              </SelectField>
            </label>
            <label>
              Price (KRW)
              <input
                name="price"
                type="number"
                inputMode="numeric"
                min="1"
                max="999999999"
                required
                defaultValue={product?.price}
              />
            </label>
          </div>
          <div className="adm-pair">
            <label>Edition or format
              <input name="edition" maxLength={32} defaultValue={product?.edition} />
            </label>
            <label>Release date
              <input name="releaseDate" type="date" defaultValue={product?.releaseDate} />
            </label>
          </div>
          <label>
            Description
            <textarea name="description" maxLength={4000} rows={6} defaultValue={product?.description} />
          </label>
          <label>
            Options (optional)
            <input
              name="options"
              value={optionText}
              onChange={(event) => setOptionText(event.target.value)}
              placeholder="Sky version, Cloud version"
            />
            <small>Separate options with commas.</small>
          </label>
          {options.length > 0 && photos.length > 0 && (
            <div className="adm-option-covers">
              <h3>Option covers</h3>
              {[...new Set(options)].slice(0, 50).map((option) => {
                const selected = photos.find((photo) => photo.src === covers.get(option))
                function assign(src?: string) {
                  setCovers((current) => new Map(current).set(option, src))
                  dirty(true)
                }
                return (
                  <fieldset key={option}>
                    <legend>{option}</legend>
                    <div className="adm-cover-options">
                      <button type="button" aria-pressed={!selected} onClick={() => assign()}>Use default</button>
                      {photos.map((photo, index) => (
                        <button type="button" key={photo.src} aria-pressed={selected === photo}
                          aria-label={option + ' image ' + (index + 1)} onClick={() => assign(photo.src)}>
                          <img src={photo.src} alt="" />
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )
              })}
            </div>
          )}
        </section>
        <div className="adm-stack">
          <PhotoInput
            photos={photos}
            change={(next) => {
              dirty(true)
              setPhotos(next)
            }}
          />
          <div className="adm-panel">
            <div className="adm-fields stock-field">
              <label>Stock quantity
                <input type="number" name="stock" min="0" max="999999999" step="1" inputMode="numeric"
                  defaultValue={product?.stock} placeholder="Confirm availability" />
              </label>
              <p className="adm-sub">Leave blank for operator confirmation. All versions share stock. Orders reduce it and cancellations restore it. Products sell out automatically at zero.</p>
            </div>
            <label className="adm-toggle">
              Visible in store
              <input type="checkbox" role="switch" name="visible" defaultChecked={product?.visible ?? true} />
            </label>
            <label className="adm-toggle">
              Available to buy
              <input
                type="checkbox"
                role="switch"
                name="available"
                defaultChecked={product?.available ?? true}
              />
            </label>
          </div>
          <button type="submit" className="adm-btn adm-large">
            {busy ? <Spinner /> : <Check size={18} />}
            {product ? 'Save product' : 'Add product'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
