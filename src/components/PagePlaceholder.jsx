function PagePlaceholder({ title, description, icon: Icon }) {
  return (
    <main className="app">
      <div className="brand">
        <div className="brand-icon">
          <Icon size={36} />
        </div>

        <h1>{title}</h1>
        <p>{description}</p>
        <span>PDV Belém</span>
      </div>
    </main>
  )
}

export default PagePlaceholder