import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { MotionConfig, motion } from 'motion/react'
import { AVAILABLE_CATEGORIES } from '../data/products'
import {
  TARGET_ROLES,
  TARGET_INDUSTRIES,
  TARGET_TECHNOLOGIES,
} from '../data/targetingOptions.js'
import { useDemoData } from '../context/DemoDataContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { uploadProductMedia, validateMediaFile } from '../utils/mediaStorage.js'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'

function isValidUrl(string) {
  try {
    const parsed = new URL(string.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export default function SubmitProductPage() {
  useDocumentTitle('Submit a Product | BuildBoard')
  const navigate = useNavigate()
  const location = useLocation()
  const { addProduct, getProfile } = useDemoData()
  const { user } = useAuth()

  useEffect(() => {
    if (!user) {
      navigate('/sign-in', {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        },
        replace: true,
      })
    }
  }, [user, navigate, location])

  const [formData, setFormData] = useState({
    name: '',
    tagline: '',
    prototypeUrl: '',
    githubUrl: '',
    categories: [],
    audience: '',
    targetRoles: [],
    targetIndustries: [],
    targetTechnologies: [],
    feedbackRequest: '',
    enrollmentLimit: '',
  })

  // Media upload states (IndexedDB powered)
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreview, setCoverPreview] = useState('')
  const [imageUrl, setImageUrl] = useState('')

  const [galleryFiles, setGalleryFiles] = useState([]) // Array of { file, preview, name }

  const [videoFile, setVideoFile] = useState(null)
  const [videoPreview, setVideoPreview] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [isSavingMedia, setIsSavingMedia] = useState(false)

  const [errors, setErrors] = useState({})
  const [submittedData, setSubmittedData] = useState(null)

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  const toggleCategory = (category) => {
    setFormData((prev) => {
      const exists = prev.categories.includes(category)
      const updated = exists
        ? prev.categories.filter((c) => c !== category)
        : [...prev.categories, category]
      return { ...prev, categories: updated }
    })
    if (errors.categories) {
      setErrors((prev) => ({ ...prev, categories: undefined }))
    }
  }

  const toggleTargetRole = (role) => {
    setFormData((prev) => {
      const exists = prev.targetRoles.includes(role)
      return {
        ...prev,
        targetRoles: exists
          ? prev.targetRoles.filter((r) => r !== role)
          : [...prev.targetRoles, role],
      }
    })
  }

  const toggleTargetIndustry = (industry) => {
    setFormData((prev) => {
      const exists = prev.targetIndustries.includes(industry)
      return {
        ...prev,
        targetIndustries: exists
          ? prev.targetIndustries.filter((i) => i !== industry)
          : [...prev.targetIndustries, industry],
      }
    })
  }

  const toggleTargetTechnology = (tech) => {
    setFormData((prev) => {
      const exists = prev.targetTechnologies.includes(tech)
      return {
        ...prev,
        targetTechnologies: exists
          ? prev.targetTechnologies.filter((t) => t !== tech)
          : [...prev.targetTechnologies, tech],
      }
    })
  }

  const handleCoverFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      const validation = validateMediaFile(file)
      if (!validation.valid) {
        setErrors((prev) => ({ ...prev, cover: validation.error }))
        return
      }
      setCoverFile(file)
      const objUrl = URL.createObjectURL(file)
      setCoverPreview(objUrl)
      if (errors.cover) setErrors((prev) => ({ ...prev, cover: undefined }))
    }
  }

  const handleRemoveCover = () => {
    setCoverFile(null)
    setCoverPreview('')
    setImageUrl('')
  }

  const handleGalleryFilesChange = (e) => {
    const files = Array.from(e.target.files || [])
    const validItems = []
    for (const f of files) {
      const validation = validateMediaFile(f)
      if (!validation.valid) {
        setErrors((prev) => ({ ...prev, cover: validation.error }))
        return
      }
      validItems.push({
        file: f,
        preview: URL.createObjectURL(f),
        name: f.name,
      })
    }
    if (validItems.length === 0) return
    setGalleryFiles((prev) => [...prev, ...validItems].slice(0, 8))
    if (errors.cover) setErrors((prev) => ({ ...prev, cover: undefined }))
  }

  const handleRemoveGalleryFile = (index) => {
    setGalleryFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleVideoFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      const validation = validateMediaFile(file)
      if (!validation.valid) {
        setErrors((prev) => ({ ...prev, video: validation.error }))
        return
      }
      setVideoFile(file)
      const objUrl = URL.createObjectURL(file)
      setVideoPreview(objUrl)
      if (errors.video) setErrors((prev) => ({ ...prev, video: undefined }))
    }
  }

  const handleRemoveVideo = () => {
    setVideoFile(null)
    setVideoPreview('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validationErrors = {}

    if (!formData.name.trim()) {
      validationErrors.name = 'Product name is required.'
    }

    if (!formData.tagline.trim()) {
      validationErrors.tagline = 'A short description or tagline is required.'
    }

    if (!formData.prototypeUrl.trim()) {
      validationErrors.prototypeUrl =
        'A working prototype or deployed product link is required.'
    } else if (!isValidUrl(formData.prototypeUrl)) {
      validationErrors.prototypeUrl =
        'Enter a valid URL including http:// or https:// (e.g. https://myproduct.example).'
    }

    if (formData.githubUrl.trim() && !isValidUrl(formData.githubUrl)) {
      validationErrors.githubUrl =
        'Enter a valid GitHub URL including http:// or https:// (e.g. https://github.com/user/repo).'
    }

    if (formData.categories.length === 0) {
      validationErrors.categories =
        'Select at least one category that describes your product.'
    }

    if (!formData.audience.trim()) {
      validationErrors.audience =
        'Please define your intended audience or target users.'
    }

    if (!formData.feedbackRequest.trim()) {
      validationErrors.feedbackRequest =
        'Describe what you want testers to try or provide feedback on.'
    }

    if (formData.enrollmentLimit !== undefined && formData.enrollmentLimit !== null && formData.enrollmentLimit !== '') {
      const parsedLimit = Number(formData.enrollmentLimit)
      if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
        validationErrors.enrollmentLimit = 'Tester quota must be a whole number of at least 1 tester.'
      } else if (parsedLimit > 100000) {
        validationErrors.enrollmentLimit = 'Tester quota cannot exceed 100,000 testers.'
      }
    }

    // Mandatory Photo Validation: at least one photo file or image URL must be provided
    const hasPhoto = Boolean(
      coverFile ||
      (imageUrl && imageUrl.trim()) ||
      galleryFiles.length > 0
    )

    if (!hasPhoto) {
      validationErrors.cover =
        'Please upload at least one photo or screenshot of your prototype.'
    } else if (imageUrl.trim() && !coverFile && !isValidUrl(imageUrl)) {
      validationErrors.cover =
        'Enter a valid image URL including http:// or https://'
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    if (!user) {
      navigate('/sign-in', {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        },
        replace: true,
      })
      return
    }

    const normalizedEmail = (user.email || '').toLowerCase().trim()
    const userId = user.uid || user.id || 'anonymous'

    const requireCloudMedia = Boolean(user?.email && user?.emailVerified)

    setIsSavingMedia(true)
    setErrors({})

    try {
      // 1. Upload media files concurrently to BuildBoard Cloud Media API (or IndexedDB in local demo mode)
      const [coverSaved, galleryResults, videoSaved] = await Promise.all([
        coverFile
          ? uploadProductMedia({
              file: coverFile,
              userId,
              folder: 'covers',
              requireCloud: requireCloudMedia,
            })
          : Promise.resolve(null),
        Promise.all(
          galleryFiles.map((item) =>
            uploadProductMedia({
              file: item.file,
              userId,
              folder: 'gallery',
              requireCloud: requireCloudMedia,
            })
          )
        ),
        videoFile
          ? uploadProductMedia({
              file: videoFile,
              userId,
              folder: 'videos',
            }).catch((err) => {
              console.warn('Video file upload skipped:', err)
              return null
            })
          : Promise.resolve(null),
      ])

      let coverUrl = imageUrl.trim()
      let coverMediaId = null
      if (coverSaved) {
        if (coverSaved.isCloud && coverSaved.url) {
          coverUrl = coverSaved.url
        } else if (coverSaved.mediaId) {
          coverMediaId = coverSaved.mediaId
        }
      }

      const galleryUrls = []
      const galleryMediaIds = []
      if (Array.isArray(galleryResults)) {
        for (const saved of galleryResults) {
          if (!saved) continue
          if (saved.isCloud && saved.url) {
            galleryUrls.push(saved.url)
          } else if (saved.mediaId) {
            galleryMediaIds.push(saved.mediaId)
          }
        }
      }

      let finalVideoUrl = videoUrl.trim()
      let videoMediaId = null
      if (videoSaved) {
        if (videoSaved.isCloud && videoSaved.url) {
          finalVideoUrl = videoSaved.url
        } else if (videoSaved.mediaId) {
          videoMediaId = videoSaved.mediaId
        }
      }

      let finalCoverMediaId = coverMediaId
      if (!coverUrl && !finalCoverMediaId && galleryMediaIds.length > 0) {
        finalCoverMediaId = galleryMediaIds[0]
      }

      const finalImage = coverUrl || (galleryUrls.length > 0 ? galleryUrls[0] : '')
      const finalGallery = galleryUrls.length > 0 ? galleryUrls : (finalImage ? [finalImage] : [])

      const newProduct = await addProduct({
        name: formData.name.trim(),
        tagline: formData.tagline.trim(),
        prototypeUrl: formData.prototypeUrl.trim(),
        githubUrl: formData.githubUrl.trim(),
        categories: formData.categories,
        audience: formData.audience.trim(),
        targetRoles: formData.targetRoles,
        targetIndustries: formData.targetIndustries,
        targetTechnologies: formData.targetTechnologies,
        feedbackRequest: formData.feedbackRequest.trim(),
        enrollmentLimit: formData.enrollmentLimit ? Number(formData.enrollmentLimit) : null,
        maker: (normalizedEmail ? getProfile(normalizedEmail)?.displayName?.trim() : null) || (normalizedEmail ? normalizedEmail.split('@')[0] : 'Builder'),
        creatorEmail: normalizedEmail,
        image: finalImage,
        mediaId: finalCoverMediaId,
        gallery: finalGallery,
        galleryMediaIds,
        videoUrl: finalVideoUrl,
        videoMediaId,
      })

      if (newProduct) {
        navigate(`/products/${newProduct.slug || newProduct.id}`)
      }
    } catch (err) {
      console.error('Failed to submit product:', err)
      setErrors({ submit: err.message || 'Failed to submit prototype. Please try again.' })
    } finally {
      setIsSavingMedia(false)
    }
  }

  const handleReset = () => {
    setFormData({
      name: '',
      tagline: '',
      prototypeUrl: '',
      githubUrl: '',
      categories: [],
      audience: '',
      targetRoles: [],
      targetIndustries: [],
      targetTechnologies: [],
      feedbackRequest: '',
      enrollmentLimit: '',
    })
    setCoverFile(null)
    setCoverPreview('')
    setImageUrl('')
    setGalleryFiles([])
    setVideoFile(null)
    setVideoPreview('')
    setVideoUrl('')
    setErrors({})
    setSubmittedData(null)
  }

  if (!user) {
    return null
  }

  return (
    <MotionConfig reducedMotion="user">
      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)] transition-colors focus:outline-none flex flex-col justify-between"
      >
        <div>
          <Navbar />
          <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 lg:py-12">

          {submittedData ? (
            /* Listing Preview Mode */
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="mt-8 space-y-8"
            >
              {/* Listing Notice Banner */}
              <section
                aria-label="Listing notice"
                className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-[var(--text-main)] shadow-warm-md"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="inline-block rounded-full border border-emerald-500/30 bg-[var(--bg-surface)] px-2.5 py-0.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                      Listing Published
                    </span>
                    <h2 className="mt-2 text-xl sm:text-2xl font-display font-semibold tracking-tight text-[var(--text-main)]">
                      &ldquo;{submittedData.name}&rdquo; is Live
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                      Your prototype listing has been created and is now discoverable in the Explore catalog.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5 sm:flex-col sm:items-end">
                    <button
                      type="button"
                      onClick={() => setSubmittedData(null)}
                      className="rounded-full bg-[#1b241e] px-4 py-2 text-sm font-semibold text-white shadow-warm-sm transition hover:bg-[#2e3b32] dark:bg-[#fbfaf7] dark:text-[#0b100c] cursor-pointer"
                    >
                      ← Edit submission details
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-main)] shadow-warm-sm transition hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
                    >
                      Start new submission
                    </button>
                  </div>
                </div>
              </section>

              {/* Generated Listing View */}
              <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
                <section className="space-y-6">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {submittedData.categories.map((cat) => (
                      <span
                        key={cat}
                        className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-sm font-medium text-[var(--text-muted)]"
                      >
                        {cat}
                      </span>
                    ))}
                    <span className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-sm font-semibold text-[var(--text-muted)]">
                      Working prototype
                    </span>
                  </div>

                  <div>
                    <h1 className="text-3xl sm:text-4xl font-display font-semibold tracking-tight text-[var(--text-main)] break-words">
                      {submittedData.name}
                    </h1>
                    <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)] break-words">
                      {submittedData.tagline}
                    </p>
                  </div>

                  {/* Media Preview Box */}
                  <div className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] shadow-warm-sm">
                    {submittedData.image || coverPreview ? (
                      <img
                        src={submittedData.image || coverPreview}
                        alt={`Preview schematic for ${submittedData.name}`}
                        className="w-full h-56 object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-44 w-full flex-col items-center justify-center bg-[var(--bg-surface-subtle)] text-center p-4">
                        <span className="font-display text-4xl font-extrabold text-[#1f3a6b] dark:text-[#dbbf95]">
                          {submittedData.name?.charAt(0)?.toUpperCase() || 'P'}
                        </span>
                        <span className="mt-2 text-xs font-semibold text-[var(--text-subtle)]">
                          No preview media attached
                        </span>
                      </div>
                    )}
                    <div className="p-4 border-t border-[var(--border-main)] text-center">
                      <p className="text-sm font-bold uppercase tracking-wider text-[#1f3a6b] dark:text-[#dbbf95]">
                        Verified Prototype
                      </p>
                      <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                        Testers will open your prototype URL directly from this listing.
                      </p>
                    </div>
                  </div>

                  {/* Audience Card */}
                  <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-5 shadow-warm-sm text-[var(--text-main)] space-y-3">
                    <div>
                      <p className="text-sm font-bold uppercase tracking-wider text-[#1f3a6b] dark:text-[#dbbf95]">
                        Target Audience
                      </p>
                      <h3 className="mt-1 text-base font-display font-semibold text-[var(--text-main)]">Who it&apos;s built for</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                        {submittedData.audience}
                      </p>
                    </div>

                    {(submittedData.targetRoles?.length > 0 ||
                      submittedData.targetIndustries?.length > 0 ||
                      submittedData.targetTechnologies?.length > 0) && (
                      <div className="border-t border-[var(--border-main)] pt-3 space-y-2 text-sm">
                        {submittedData.targetRoles?.length > 0 && (
                          <div>
                            <span className="font-semibold text-[#1f3a6b] dark:text-[#dbbf95]">Target Roles: </span>
                            <span className="text-[var(--text-main)]">
                              {submittedData.targetRoles.join(', ')}
                            </span>
                          </div>
                        )}
                        {submittedData.targetIndustries?.length > 0 && (
                          <div>
                            <span className="font-semibold text-[#1f3a6b] dark:text-[#dbbf95]">Target Industries: </span>
                            <span className="text-[var(--text-main)]">
                              {submittedData.targetIndustries.join(', ')}
                            </span>
                          </div>
                        )}
                        {submittedData.targetTechnologies?.length > 0 && (
                          <div>
                            <span className="font-semibold text-[#1f3a6b] dark:text-[#dbbf95]">Relevant Technologies: </span>
                            <span className="text-[var(--text-main)]">
                              {submittedData.targetTechnologies.join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {/* Aside / Action Panel */}
                <aside className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-6 shadow-warm-md sm:p-7 space-y-5">
                  <div>
                    <p className="text-sm font-bold uppercase tracking-wider text-[#1f3a6b] dark:text-[#dbbf95]">
                      Tester Request
                    </p>
                    <h3 className="mt-1 text-xl font-display font-semibold tracking-tight text-[var(--text-main)]">What to try</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                      {submittedData.feedbackRequest}
                    </p>
                  </div>

                  <div className="border-t border-[var(--border-main)] pt-5 space-y-2.5">
                    <p className="text-sm font-bold uppercase tracking-wider text-[var(--text-main)]">
                      Verified links
                    </p>
                    <a
                      href={submittedData.prototypeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-full bg-[#1b241e] px-4 py-2.5 text-sm font-semibold text-white shadow-warm-sm transition hover:bg-[#2e3b32] dark:bg-[#fbfaf7] dark:text-[#0b100c]"
                    >
                      <span>Open working prototype</span>
                      <span aria-hidden="true">↗</span>
                    </a>

                    {submittedData.githubUrl && (
                      <a
                        href={submittedData.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-main)] shadow-warm-sm transition hover:bg-[var(--bg-surface-subtle)]"
                      >
                        <span>View GitHub repository</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>

                  <div className="border-t border-[var(--border-main)] pt-3 text-sm leading-relaxed text-[var(--text-subtle)]">
                    <p className="flex items-center gap-1.5">
                      <svg className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Prototype URL format verified: <code className="break-all font-mono text-sm font-semibold text-[var(--text-main)]">{submittedData.prototypeUrl}</code></span>
                    </p>
                  </div>
                </aside>
              </div>
            </motion.div>
          ) : (
            /* Submission Form */
            <div className="mt-8">
              <section className="pb-8 border-b border-[var(--border-main)]">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-semibold tracking-tight text-[var(--text-main)]">
                  Submit your prototype
                </h1>
                <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-[var(--text-muted)]">
                  Share a working prototype or deployed product with the BuildBoard community.
                  Tell testers who it&apos;s for and what feedback you need to build what&apos;s next.
                </p>
              </section>

              <form
                onSubmit={handleSubmit}
                noValidate
                className="mt-8 space-y-8 text-[var(--text-main)]"
              >
                {/* Product Name */}
                <div>
                  <label
                    htmlFor="product-name"
                    className="block text-sm font-semibold text-[var(--text-main)]"
                  >
                    Product name <span className="text-[#1f3a6b] dark:text-[#dbbf95]">*</span>
                  </label>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    The working name of your application, tool, or prototype.
                  </p>
                  <input
                    id="product-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="e.g. Planwell, Weeknote, TaskSpark"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'name-error' : undefined}
                    className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] transition outline-none focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 ${
                      errors.name
                        ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/20'
                        : 'border-[var(--border-main)]'
                    }`}
                  />
                  {errors.name && (
                    <p id="name-error" className="mt-1 text-sm font-semibold text-rose-500">
                      {errors.name}
                    </p>
                  )}
                </div>

                {/* Tagline */}
                <div>
                  <label
                    htmlFor="product-tagline"
                    className="block text-sm font-semibold text-[var(--text-main)]"
                  >
                    Short description / tagline <span className="text-[#1f3a6b] dark:text-[#dbbf95]">*</span>
                  </label>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    A concise one-line summary of what it does.
                  </p>
                  <input
                    id="product-tagline"
                    type="text"
                    value={formData.tagline}
                    onChange={(e) => handleInputChange('tagline', e.target.value)}
                    placeholder="e.g. Collaborative task planning for remote engineers"
                    aria-invalid={Boolean(errors.tagline)}
                    aria-describedby={errors.tagline ? 'tagline-error' : undefined}
                    className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] transition outline-none focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 ${
                      errors.tagline
                        ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/20'
                        : 'border-[var(--border-main)]'
                    }`}
                  />
                  {errors.tagline && (
                    <p id="tagline-error" className="mt-1 text-sm font-semibold text-rose-500">
                      {errors.tagline}
                    </p>
                  )}
                </div>

                {/* Working Prototype URL */}
                <div>
                  <label
                    htmlFor="product-url"
                    className="block text-sm font-semibold text-[var(--text-main)]"
                  >
                    Working prototype URL <span className="text-[#1f3a6b] dark:text-[#dbbf95]">*</span>
                  </label>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    A working web app, test deployment, or live prototype link.
                  </p>
                  <input
                    id="product-url"
                    type="url"
                    value={formData.prototypeUrl}
                    onChange={(e) => handleInputChange('prototypeUrl', e.target.value)}
                    placeholder="https://myproduct.example"
                    aria-invalid={Boolean(errors.prototypeUrl)}
                    aria-describedby={errors.prototypeUrl ? 'prototypeUrl-error' : undefined}
                    className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] transition outline-none focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 ${
                      errors.prototypeUrl
                        ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/20'
                        : 'border-[var(--border-main)]'
                    }`}
                  />
                  {errors.prototypeUrl && (
                    <p id="prototypeUrl-error" className="mt-1 text-sm font-semibold text-rose-500">
                      {errors.prototypeUrl}
                    </p>
                  )}
                </div>

                {/* GitHub Repository Link */}
                <div>
                  <label
                    htmlFor="product-github"
                    className="block text-sm font-semibold text-[var(--text-main)]"
                  >
                    GitHub repository <span className="text-sm font-normal text-[var(--text-subtle)]">(Optional)</span>
                  </label>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    If your prototype is open source, share the repo with testers.
                  </p>
                  <input
                    id="product-github"
                    type="url"
                    value={formData.githubUrl}
                    onChange={(e) => handleInputChange('githubUrl', e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    aria-invalid={Boolean(errors.githubUrl)}
                    aria-describedby={errors.githubUrl ? 'githubUrl-error' : undefined}
                    className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] transition outline-none focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 ${
                      errors.githubUrl
                        ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/20'
                        : 'border-[var(--border-main)]'
                    }`}
                  />
                  {errors.githubUrl && (
                    <p id="githubUrl-error" className="mt-1 text-sm font-semibold text-rose-500">
                      {errors.githubUrl}
                    </p>
                  )}
                </div>

                {/* ── Product Media & Demo Video (IndexedDB Powered) ── */}
                <div className="pt-8 border-t border-[var(--border-main)] space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-main)] pb-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-display font-bold text-[var(--text-main)]">
                          Product Media & Walkthrough
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-subtle)]">
                        Upload screenshots stored in BuildBoard Cloud Media DB (PNG, JPG, WebP, GIF, SVG up to 10MB) so every tester sees them across devices.
                      </p>
                    </div>
                  </div>

                  {/* 1. Cover Image */}
                  <div className="space-y-3">
                    <label htmlFor="cover-file-upload" className="block text-sm font-semibold text-[var(--text-main)]">
                      Primary Cover Photo <span className="text-[#1f3a6b] dark:text-[#dbbf95]">*</span>{' '}
                      <span className="text-xs font-normal text-[var(--text-subtle)]">(Required: upload photo or provide image link)</span>
                    </label>

                    {/* Multi-user Media Notice */}
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-[var(--text-main)] flex items-start gap-2.5">
                      <svg className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                      <div>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">Multi-User Media Notice:</span> Direct file uploads are stored in this device&apos;s browser IndexedDB for local preview. To ensure other testers across different devices and browsers can see your media, enter hosted public URLs (e.g., Cloudinary, Imgur, S3, or Firebase Storage).
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 items-start">
                      {/* Upload box */}
                      <div>
                        <label
                          htmlFor="cover-file-upload"
                          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition ${
                            errors.cover
                              ? 'border-rose-500 bg-rose-50/20 dark:bg-rose-950/20'
                              : 'border-[var(--border-main)] bg-[var(--bg-surface)] hover:border-[#1f3a6b] dark:hover:border-[#dbbf95] hover:bg-[var(--bg-surface-subtle)]'
                          }`}
                        >
                          <svg className={`h-8 w-8 mb-1.5 ${errors.cover ? 'text-rose-500' : 'text-[#1f3a6b] dark:text-[#dbbf95]'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                            <circle cx="9" cy="9" r="2" />
                            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                          </svg>
                          <span className="text-xs sm:text-sm font-semibold text-[var(--text-main)]">
                            {coverFile ? coverFile.name : 'Choose cover photo file'}
                          </span>
                          <span className="text-[11px] text-[var(--text-subtle)] mt-0.5">
                            PNG, JPG, WebP, SVG (Max 10MB)
                          </span>
                          <input
                            id="cover-file-upload"
                            type="file"
                            accept="image/*"
                            onChange={handleCoverFileChange}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {/* Or image URL */}
                      <div>
                        <input
                          type="url"
                          value={imageUrl}
                          onChange={(e) => {
                            setImageUrl(e.target.value)
                            if (e.target.value) {
                              setCoverPreview(e.target.value)
                              if (errors.cover) setErrors((prev) => ({ ...prev, cover: undefined }))
                            }
                          }}
                          placeholder="Or paste image URL (https://...)"
                          className={`w-full rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5 text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] outline-none transition focus:border-[#1f3a6b] dark:focus:border-[#dbbf95] ${
                            errors.cover && !coverFile
                              ? 'border-rose-500'
                              : 'border-[var(--border-main)]'
                          }`}
                        />
                        <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                          Upload your screenshot/mockup above or paste a direct image URL.
                        </p>
                      </div>
                    </div>

                    {/* Cover Preview */}
                    {coverPreview && (
                      <div className="relative mt-2 inline-block overflow-hidden rounded-xl border border-[var(--border-main)] shadow-xs">
                        <img
                          src={coverPreview}
                          alt="Cover preview"
                          className="h-32 w-56 object-cover"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveCover}
                          className="absolute top-1.5 right-1.5 rounded-full bg-black/70 p-1 text-white hover:bg-black transition cursor-pointer"
                          title="Remove cover image"
                        >
                          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </div>
                    )}
                    {errors.cover && (
                      <p id="cover-error" className="mt-1 text-sm font-semibold text-rose-500">
                        {errors.cover}
                      </p>
                    )}
                  </div>

                  {/* 2. Additional Gallery Screenshots */}
                  <div className="space-y-3 border-t border-[var(--border-main)] pt-4">
                    <div className="flex items-center justify-between">
                      <label className="block text-sm font-semibold text-[var(--text-main)]">
                        Additional Screenshots Gallery <span className="text-xs font-normal text-[var(--text-subtle)]">(Up to 8 screenshots)</span>
                      </label>
                      {galleryFiles.length > 0 && (
                        <span className="text-xs font-semibold text-[#1f3a6b] dark:text-[#dbbf95]">
                          {galleryFiles.length} uploaded
                        </span>
                      )}
                    </div>

                    <label
                      htmlFor="gallery-files-upload"
                      className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-main)] bg-[var(--bg-surface)] p-3 text-xs sm:text-sm font-semibold text-[var(--text-main)] cursor-pointer hover:border-[#1f3a6b] dark:hover:border-[#dbbf95] hover:bg-[var(--bg-surface-subtle)] transition"
                    >
                      <svg className="h-4 w-4 text-[#1f3a6b] dark:text-[#dbbf95]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      <span>Add screenshots to gallery (Max 10MB each)</span>
                      <input
                        id="gallery-files-upload"
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleGalleryFilesChange}
                        className="sr-only"
                      />
                    </label>

                    {galleryFiles.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-2.5">
                        {galleryFiles.map((item, idx) => (
                          <div key={idx} className="relative overflow-hidden rounded-lg border border-[var(--border-main)]">
                            <img src={item.preview} alt={`Screenshot ${idx + 1}`} className="h-16 w-24 object-cover" />
                            <button
                              type="button"
                              onClick={() => handleRemoveGalleryFile(idx)}
                              className="absolute top-1 right-1 rounded-full bg-black/75 p-0.5 text-white hover:bg-black transition cursor-pointer"
                              title="Remove screenshot"
                            >
                              <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 3. Product Demo Video Walkthrough */}
                  <div className="space-y-3 border-t border-[var(--border-main)] pt-4">
                    <label className="block text-sm font-semibold text-[var(--text-main)]">
                      Product Video Walkthrough <span className="text-xs font-normal text-[var(--text-subtle)]">(Upload video or paste Loom/YouTube link)</span>
                    </label>

                    <div className="grid gap-4 sm:grid-cols-2 items-start">
                      {/* Video file upload */}
                      <div>
                        <label
                          htmlFor="video-file-upload"
                          className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-main)] bg-[var(--bg-surface)] p-4 text-center cursor-pointer transition hover:border-[#1f3a6b] dark:hover:border-[#dbbf95] hover:bg-[var(--bg-surface-subtle)]"
                        >
                          <svg className="h-8 w-8 text-[#1f3a6b] dark:text-[#dbbf95] mb-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polygon points="23 7 16 12 23 17 23 7" />
                            <rect width="15" height="14" x="1" y="5" rx="2" ry="2" />
                          </svg>
                          <span className="text-xs sm:text-sm font-semibold text-[var(--text-main)]">
                            {videoFile ? videoFile.name : 'Upload video file'}
                          </span>
                          <span className="text-[11px] text-[var(--text-subtle)] mt-0.5">
                            MP4, WebM (Max 50MB)
                          </span>
                          <input
                            id="video-file-upload"
                            type="file"
                            accept="video/*"
                            onChange={handleVideoFileChange}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {/* Video URL */}
                      <div>
                        <input
                          type="url"
                          value={videoUrl}
                          onChange={(e) => setVideoUrl(e.target.value)}
                          placeholder="Or paste video URL (Loom, YouTube, MP4)"
                          className="w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] outline-none focus:border-[#1f3a6b] dark:focus:border-[#dbbf95]"
                        />
                        <p className="mt-1 text-[11px] text-[var(--text-subtle)]">
                          Supports Loom shares, YouTube previews, or direct MP4 links.
                        </p>
                      </div>
                    </div>

                    {/* Video file preview player */}
                    {videoPreview && (
                      <div className="mt-3 overflow-hidden rounded-2xl border border-[var(--border-main)] bg-black shadow-warm-sm">
                        <div className="flex items-center justify-between bg-[var(--bg-surface)] px-4 py-2 border-b border-[var(--border-main)] text-xs">
                          <span className="font-semibold text-[var(--text-main)] truncate max-w-xs">
                            🎬 Video Preview: {videoFile?.name}
                          </span>
                          <button
                            type="button"
                            onClick={handleRemoveVideo}
                            className="text-xs font-semibold text-rose-500 hover:text-rose-600 transition cursor-pointer"
                          >
                            Remove video
                          </button>
                        </div>
                        <video
                          src={videoPreview}
                          controls
                          playsInline
                          className="w-full max-h-60 object-contain bg-black"
                        />
                      </div>
                    )}
                    {errors.video && (
                      <p className="text-xs font-semibold text-rose-500">{errors.video}</p>
                    )}
                  </div>
                </div>

                {/* Category Selection */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="block text-sm font-semibold text-[var(--text-main)]">
                      Categories <span className="text-[#1f3a6b] dark:text-[#dbbf95]">*</span>
                    </span>
                    <div className="flex items-center gap-2">
                      {formData.categories.length > 0 && (
                        <>
                          <span className="rounded-full bg-[#1f3a6b]/10 dark:bg-[#dbbf95]/10 px-2.5 py-0.5 text-xs font-bold text-[#1f3a6b] dark:text-[#dbbf95]">
                            {formData.categories.length} selected
                          </span>
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, categories: [] }))}
                            className="text-xs font-semibold text-[var(--text-subtle)] hover:text-[#1f3a6b] dark:hover:text-[#dbbf95] transition-colors cursor-pointer"
                          >
                            Clear
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    Select relevant categories to help testers find and filter your listing.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {AVAILABLE_CATEGORIES.map((category) => {
                      const isSelected = formData.categories.includes(category)
                      return (
                        <button
                          key={category}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleCategory(category)}
                          className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition cursor-pointer ${
                            isSelected
                              ? 'border-[#1f3a6b] bg-[#1f3a6b] text-white dark:border-[#dbbf95] dark:bg-[#dbbf95] dark:text-[#15203a] shadow-warm-sm'
                              : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {isSelected && (
                            <svg className="h-3 w-3 inline-block mr-1 stroke-[3]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                          {category}
                        </button>
                      )
                    })}
                  </div>
                  {errors.categories && (
                    <p className="mt-1.5 text-sm font-semibold text-rose-500">
                      {errors.categories}
                    </p>
                  )}
                </div>

                {/* Target Audience Definition */}
                <div>
                  <label
                    htmlFor="product-audience"
                    className="block text-sm font-semibold text-[var(--text-main)]"
                  >
                    Target audience <span className="text-[#1f3a6b] dark:text-[#dbbf95]">*</span>
                  </label>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    Describe who this product is built for (e.g. Remote design leads, high school tutors).
                  </p>
                  <input
                    id="product-audience"
                    type="text"
                    value={formData.audience}
                    onChange={(e) => handleInputChange('audience', e.target.value)}
                    placeholder="e.g. Independent developers shipping React and Node apps"
                    aria-invalid={Boolean(errors.audience)}
                    aria-describedby={errors.audience ? 'audience-error' : undefined}
                    className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] transition outline-none focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 ${
                      errors.audience
                        ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/20'
                        : 'border-[var(--border-main)]'
                    }`}
                  />
                  {errors.audience && (
                    <p id="audience-error" className="mt-1 text-sm font-semibold text-rose-500">
                      {errors.audience}
                    </p>
                  )}
                </div>

                {/* Multi-Dimensional Targeting Criteria */}
                <div className="pt-8 border-t border-[var(--border-main)] space-y-5">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[#1f3a6b] dark:text-[#dbbf95]">
                      Detailed Tester Matching Criteria
                    </h3>
                    <p className="mt-0.5 text-sm text-[var(--text-muted)]">
                      Specify relevant roles, industries, or technologies to enable transparent recommendation matching for testers.
                    </p>
                  </div>

                  {/* Target Roles */}
                  <div>
                    <span className="block text-sm font-semibold text-[var(--text-main)]">
                      Target roles
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {TARGET_ROLES.map((role) => {
                        const isSelected = formData.targetRoles.includes(role)
                        return (
                          <button
                            key={role}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => toggleTargetRole(role)}
                            className={`rounded-full border px-3 py-1 text-sm font-medium transition cursor-pointer ${
                              isSelected
                                ? 'border-[#1f3a6b] bg-[#1f3a6b] text-white dark:border-[#dbbf95] dark:bg-[#dbbf95] dark:text-[#15203a] shadow-warm-sm'
                                : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)]'
                            }`}
                          >
                            {isSelected && (
                              <svg className="h-3 w-3 inline-block mr-1 stroke-[3]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                            {role}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Target Industries */}
                  <div>
                    <span className="block text-sm font-semibold text-[var(--text-main)]">
                      Target industries
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {TARGET_INDUSTRIES.map((industry) => {
                        const isSelected = formData.targetIndustries.includes(industry)
                        return (
                          <button
                            key={industry}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => toggleTargetIndustry(industry)}
                            className={`rounded-full border px-3 py-1 text-sm font-medium transition cursor-pointer ${
                              isSelected
                                ? 'border-[#1f3a6b] bg-[#1f3a6b] text-white dark:border-[#dbbf95] dark:bg-[#dbbf95] dark:text-[#15203a] shadow-warm-sm'
                                : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)]'
                            }`}
                          >
                            {isSelected && (
                              <svg className="h-3 w-3 inline-block mr-1 stroke-[3]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                            {industry}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Relevant Technologies */}
                  <div>
                    <span className="block text-sm font-semibold text-[var(--text-main)]">
                      Relevant technologies & tools
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {TARGET_TECHNOLOGIES.map((tech) => {
                        const isSelected = formData.targetTechnologies.includes(tech)
                        return (
                          <button
                            key={tech}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => toggleTargetTechnology(tech)}
                            className={`rounded-full border px-3 py-1 text-sm font-medium transition cursor-pointer ${
                              isSelected
                                ? 'border-[#1f3a6b] bg-[#1f3a6b] text-white dark:border-[#dbbf95] dark:bg-[#dbbf95] dark:text-[#15203a] shadow-warm-sm'
                                : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)]'
                            }`}
                          >
                            {isSelected && (
                              <svg className="h-3 w-3 inline-block mr-1 stroke-[3]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                            {tech}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Feedback Request */}
                <div>
                  <label
                    htmlFor="product-feedback-request"
                    className="block text-sm font-semibold text-[var(--text-main)]"
                  >
                    What should testers try or comment on? <span className="text-[#1f3a6b] dark:text-[#dbbf95]">*</span>
                  </label>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    Provide concrete instructions or questions to guide tester exploration.
                  </p>
                  <textarea
                    id="product-feedback-request"
                    rows={3}
                    value={formData.feedbackRequest}
                    onChange={(e) => handleInputChange('feedbackRequest', e.target.value)}
                    placeholder="e.g. Try onboarding and setting up a new project. Tell us if any steps felt confusing or if loading was slow."
                    aria-invalid={Boolean(errors.feedbackRequest)}
                    aria-describedby={errors.feedbackRequest ? 'feedbackRequest-error' : undefined}
                    className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] transition outline-none focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 ${
                      errors.feedbackRequest
                        ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/20'
                        : 'border-[var(--border-main)]'
                    }`}
                  />
                  {errors.feedbackRequest && (
                    <p id="feedbackRequest-error" className="mt-1 text-sm font-semibold text-rose-500">
                      {errors.feedbackRequest}
                    </p>
                  )}
                </div>

                {/* Tester Capacity / Quota Limit (Optional) */}
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="product-enrollment-limit"
                      className="block text-sm font-semibold text-[var(--text-main)]"
                    >
                      Tester enrollment limit / capacity <span className="text-sm font-normal text-[var(--text-subtle)]">(Optional)</span>
                    </label>
                    {formData.enrollmentLimit && (
                      <button
                        type="button"
                        onClick={() => handleInputChange('enrollmentLimit', '')}
                        className="text-xs font-semibold text-[var(--text-subtle)] hover:text-[#1f3a6b] dark:hover:text-[#dbbf95] transition-colors cursor-pointer"
                      >
                        Set to unlimited
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-[var(--text-subtle)]">
                    Cap the maximum number of testers who can unlock this prototype. Leave empty for unlimited tester enrollments. You can adjust this limit anytime in your Builder Dashboard.
                  </p>
                  <div className="relative mt-1.5 max-w-xs">
                    <input
                      id="product-enrollment-limit"
                      type="number"
                      min="1"
                      max="100000"
                      step="1"
                      value={formData.enrollmentLimit}
                      onChange={(e) => handleInputChange('enrollmentLimit', e.target.value)}
                      placeholder="e.g. 10 (or leave empty)"
                      aria-invalid={Boolean(errors.enrollmentLimit)}
                      aria-describedby={errors.enrollmentLimit ? 'enrollmentLimit-error' : undefined}
                      className={`w-full rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-mono text-[var(--text-main)] placeholder:text-[var(--text-subtle)] transition outline-none focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 ${
                        errors.enrollmentLimit
                          ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/20'
                          : 'border-[var(--border-main)]'
                      }`}
                    />
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-xs text-[var(--text-subtle)]">
                      testers max
                    </div>
                  </div>
                  {errors.enrollmentLimit && (
                    <p id="enrollmentLimit-error" className="mt-1 text-sm font-semibold text-rose-500">
                      {errors.enrollmentLimit}
                    </p>
                  )}
                </div>

                {/* Submit & Demo Notice */}
                <div className="border-t border-[var(--border-main)] pt-6">
                  {errors.submit && (
                    <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm font-medium text-rose-500">
                      {errors.submit}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isSavingMedia}
                    className="w-full sm:w-auto rounded-full bg-[#1f3a6b] px-8 py-3.5 text-sm font-semibold text-white shadow-warm-sm transition duration-150 hover:bg-[#182f56] dark:bg-[#dbbf95] dark:text-[#15203a] dark:hover:bg-[#ecdcc2] active:translate-y-0.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSavingMedia ? 'Saving media...' : 'Submit prototype & view listing →'}
                  </button>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-subtle)]">
                    Submitting publishes your prototype to the Explore directory and makes it immediately discoverable to matching testers.
                  </p>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

        <Footer />
      </main>
    </MotionConfig>
  )
}
