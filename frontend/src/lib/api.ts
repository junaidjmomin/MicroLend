import axios from 'axios'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_BACKEND_URL
    ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/api`
    : 'http://localhost:3001/api',
})

export const uploadStatement = (file: File, walletAddress: string) => {
  const formData = new FormData()
  formData.append('statement', file)
  formData.append('walletAddress', walletAddress)
  return api.post('/statement/upload', formData)
}

export const getAnalysis = (walletAddress: string) =>
  api.get(`/statement/analysis/${walletAddress}`)

export const getETHPrice = () => api.get('/price/eth-inr')

export const convertPrice = (amountINR?: number, amountWei?: string) =>
  api.get('/price/convert', { params: { amountINR, amountWei } })

export const getBorrower = (walletAddress: string) =>
  api.get(`/borrower/${walletAddress}`)

export const getMarketplace = () => api.get('/loans/marketplace')

export const getLoan = (loanId: string) => api.get(`/loans/${loanId}`)

export default api
