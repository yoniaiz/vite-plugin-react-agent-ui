await remove("view-2"); const v = `function PendingList() {
 const { data: reviews = [] } = useGetList("reviews", { filter: { status: "pending" }, pagination: { page: 1, perPage: 100 }, sort: { field: "date", order: "DESC" } });
 const { data: customers = [] } = useGetMany("customers", { ids: reviews.map(r => r.customer_id) });
 const { data: products = [] } = useGetMany("products", { ids: reviews.map(r => r.product_id) });
 const [update] = useUpdate();
 const notify = useNotify();
 return (<Box sx={{ p: 1 }}>{reviews.length === 0 ? <Typography>No pending reviews</Typography> : reviews.map(r => { const c = customers.find(x => x && x.id === r.customer_id); const p = products.find(x => x && x.id === r.product_id); return (<Card key={r.id} sx={{ mb: 1 }}><CardContent><Typography variant="h6">{c ? c.first_name + " " + c.last_name : "…"}</Typography><Typography color="textSecondary">Poster: {p ? p.reference : "…"}</Typography><Typography>Rating: {r.rating} / 5</Typography><Box component="button" onClick={() => update("reviews", { id: r.id, data: { status: "accepted" }, previousData: r }, { onSuccess: () => notify("Review accepted") })}>Accept</Box></CardContent></Card>); })}</Box>);
}`; return await replace("view-1", v, { title: "Pending reviews" });