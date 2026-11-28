import { Request, Response, Router } from "express";
import { middleware } from "./middleware";
import { Invoice, InvoiceType } from "../libs/mongoose/models/invoice.model";
import { Schedule, ScheduleType } from "../libs/mongoose/models/schedule.model";
import { User } from "../libs/mongoose/models/user.model";
import { Types } from "mongoose";

const route = Router();

// download invoice
route.get("/api/download/invoice/:id", middleware, async (req: Request, res: Response) => {
    const userId = req.user?._id;

    try {
        if(!userId) {
            return res.json({ success: false, message: "Invalid user id"})
        }
        const user = await User.findOne({_id: userId}).select("username phone banks");
        if (!user) throw new Error("Pengguna tidak ditemukan.");

        const invoice = await Invoice.findOne({_id: req.params.id}) as InvoiceType | null;

        if(!invoice) throw new Error("Invoice tidak ditemukan");

        const result = {
            invoice,
            user,
        }

        return res.json({ success: true, result, message: ""})
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})

// save invoice
route.post("/api/invoice", middleware, async (req: Request, res: Response) => {
    const userId = req.user?._id;

    try {
        if(!userId) {
            return res.json({ success: false, message: "Invalid user id"})
        }

        const {_id, ...data} = req.body;
        const totalIDR = data.currency === "IDR" ? data.total : (data.total * data.rate);

        if (_id) {

            const invoice = await Invoice.findOneAndUpdate({_id}, {$set: {...data, totalIDR}}, {
                returnDocument: "after",
                runValidators: true
            });
    
            if (!invoice) {
                throw new Error("Gagal menyimpan invoice")
            }
    
            return res.json({ message: "Berhasil menyimpan invoice", success: true, result: invoice });
        } else {
            const invoice = await Invoice.create({
                ...data,
                _id: new Types.ObjectId(),
                userId,
                totalIDR,
            })
            return res.json({ message: "Berhasil menyimpan invoice", success: true, result: invoice });
        }
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})

// get invoices
route.get("/api/invoices", middleware, async (req: Request, res: Response) => {
    try {
        const user = req.user;
        if (!user) throw new Error("Pengguna tidak ditemukan.");

        const invoices = await Invoice.find({ userId: user._id })

        return res.json({ message: "", success: true, result: invoices });
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})

// get invoices report
route.get("/api/invoices/report", middleware, async (req: Request, res: Response) => {
    try {
        const user = req.user;
        if (!user) throw new Error("Pengguna tidak ditemukan.");
        const userId = new Types.ObjectId(user._id);
        const reports = await Invoice.aggregate([
            {
                $match: {
                    userId
                }
            }, {
                $group: {
                    _id: {
                        year: { $year: "$date" },
                        month: { $month: "$date" }
                    },
                    total: {
                        $sum: "$totalIDR"
                    },
                    count: {
                        $sum: 1
                    }
                }
            }, {
                $sort: {
                    "_id.year": 1,
                    "_id.month": 1
                }
            }
        ])

        return res.json({ message: "report", success: true, result: reports });
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})

// view invoice
route.get("/api/invoice/:id", middleware, async (req: Request, res: Response) => {
    try {
        const invoiceId = req.params.id;

        if (!invoiceId) throw new Error("Pengguna tidak ditemukan.");

        const invoice = await Invoice.findOne({ _id: invoiceId }).populate({
            path: "batch",
            model: Schedule,
        });

        return res.json({ message: "", success: true, result: invoice });
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})

// search invoice by month
route.get("/api/filter-month/invoice/:month/:year", middleware, async (req: Request, res: Response) => {
    try {
        const userId = req.user?._id;
        if (!userId) throw new Error("Pengguna tidak ditemukan.");
        const month = Number(req.params.month);
        const year = Number(req.params.year);

        const monthIndex = month - 1;

        const startDate = new Date(year, monthIndex - 1, 1, 0, 0, 0, 0);
        const endDate = new Date(year, monthIndex + 2, 0, 23, 59, 59, 999);

        const invoices = await Invoice.find({
            userId,
            "batch.date": {
                    $gte: startDate,
                    $lt: endDate,
                }
            });

        return res.json({ message: "", success: true, result: invoices });
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})

// search invoice by name
route.get("/api/search/invoice/:name", middleware, async (req: Request, res: Response) => {
    try {
        const search = req.params.name as string;
        const userId = req.user?._id;

        if (!search || !userId) throw new Error("Invoice tidak tersedia.");

        const regex = new RegExp(
            search
                .split("")
                .map(char => char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
                .join(".*"),
            "i"
        );
        
        const year = new Date().getFullYear();
        const monthIndex = new Date().getMonth();

        const startDate = new Date(year, monthIndex - 1, 1, 0, 0, 0, 0);
        const endDate = new Date(year, monthIndex + 2, 0, 23, 59, 59, 999);

        const invoices = await Invoice.find({
            customer: regex,
            "batch.date": {
                $gte: startDate,
                $lt: endDate
            },
            userId,
        });

        return res.json({ message: "", success: true, result: invoices });
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})

// delete invoice
route.delete("/api/delete/invoice/:id", middleware, async (req: Request, res: Response) => {
    const userId = req.user?._id;

    try {
        if(!userId) {
            return res.json({ success: false, message: "Invalid user id"})
        }
        const user = await User.findOne({_id: userId}).select("username phone banks");
        if (!user) throw new Error("Pengguna tidak ditemukan.");

        const invoice = await Invoice.deleteOne({_id: req.params.id})

        if(!invoice.deletedCount) throw new Error("Invoice tidak ditemukan");
        return res.json({ success: true, message: "Berhasil menghapus invoice"})
    } catch (error: unknown) {
        if(error instanceof Error) {
            console.error(error.message)
            return res.json({ message: error.message, success: false})
        }
    }
})
export const invoiceRoute = route;

